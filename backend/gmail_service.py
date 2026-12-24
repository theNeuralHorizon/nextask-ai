"""
NexTask — Gmail OAuth Service
Handles Google OAuth flow, fetches real inbox via Gmail API,
and falls back to simulated emails when not authenticated.
"""

import base64
import json
import os
from datetime import datetime

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

# Scopes for Gmail API
SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.modify",
]

CLIENT_SECRET_FILE = os.getenv(
    "CLIENT_SECRET_FILE_PATH",
    os.path.join(
        os.path.dirname(os.path.dirname(__file__)),
        "client_secret_561686080095-gkthpg942vio1loh540bhhml0l8m2tr4.apps.googleusercontent.com.json",
    ),
)

OAUTH_CALLBACK_URL = os.getenv(
    "OAUTH_CALLBACK_URL",
    "http://localhost:8000/api/gmail/callback",
)


def _load_client_config() -> dict:
    """Load the Google OAuth client config from the JSON env var or file."""
    # 1. Check environment variable first
    env_json = os.getenv("GMAIL_CLIENT_SECRET_JSON")
    if env_json:
        try:
            return json.loads(env_json)
        except ValueError as e:
            print(f"Failed to parse GMAIL_CLIENT_SECRET_JSON environment variable: {e}")

    # 2. Fall back to local file
    if os.path.exists(CLIENT_SECRET_FILE):
        with open(CLIENT_SECRET_FILE) as f:
            return json.load(f)

    raise FileNotFoundError(
        f"Google OAuth client config not found. Neither GMAIL_CLIENT_SECRET_JSON "
        f"env var nor file at {CLIENT_SECRET_FILE} is available."
    )


def create_auth_flow(state: str) -> Flow:
    """Create an OAuth flow and return the authorization URL."""
    client_config = _load_client_config()
    flow = Flow.from_client_config(
        client_config,
        scopes=SCOPES,
        state=state,
    )
    flow.redirect_uri = OAUTH_CALLBACK_URL
    return flow


def credentials_from_store(store_module) -> Credentials | None:
    """Build a Credentials object from stored credentials."""
    creds_data = store_module.get_gmail_credentials()
    token = creds_data.get("access_token")
    refresh = creds_data.get("refresh_token")
    expires_at = creds_data.get("expires_at")

    if not token:
        return None

    creds = Credentials(
        token=token,
        refresh_token=refresh,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=_load_client_config()["web"]["client_id"],
        client_secret=_load_client_config()["web"]["client_secret"],
        expiry=datetime.fromisoformat(expires_at) if expires_at else None,
        scopes=SCOPES,
    )
    return creds


def save_credentials_to_store(store_module, creds: Credentials):
    """Persist credentials to the store."""
    store_module.set_gmail_credentials(
        access_token=creds.token,
        refresh_token=creds.refresh_token,
        expires_in=int(creds.expiry.timestamp() - datetime.now().timestamp())
        if creds.expiry
        else 3600,
    )
    store_module.set_gmail_auth_mode(True)


def refresh_credentials(store_module, creds: Credentials) -> Credentials | None:
    """Refresh the credentials if expired."""
    try:
        creds.refresh(Request())
        save_credentials_to_store(store_module, creds)
        return creds
    except Exception as e:  # noqa: BLE001
        print(f"Gmail token refresh failed: {e}")
        store_module.clear_gmail_credentials()
        store_module.set_gmail_auth_mode(False)
        return None


def get_valid_credentials(store_module) -> Credentials | None:
    """Get valid credentials, refreshing if necessary."""
    creds = credentials_from_store(store_module)
    if not creds:
        return None
    if creds.expired and creds.refresh_token:
        return refresh_credentials(store_module, creds)
    return creds


def fetch_real_emails(store_module, max_results: int = 20) -> list[dict]:
    """
    Fetch real emails from Gmail API.
    Returns a list of email dicts or empty list on failure.
    """
    creds = get_valid_credentials(store_module)
    if not creds:
        return []

    try:
        service = build("gmail", "v1", credentials=creds)
        # Query for recent primary inbox messages
        results = (
            service.users()
            .messages()
            .list(userId="me", maxResults=max_results, q="in:inbox")
            .execute()
        )
        messages = results.get("messages", [])

        emails = []
        for msg in messages:
            try:
                msg_data = (
                    service.users()
                    .messages()
                    .get(userId="me", id=msg["id"], format="full")
                    .execute()
                )
                headers = {
                    h["name"].lower(): h["value"]
                    for h in msg_data["payload"]["headers"]
                }

                # Extract body
                body = ""
                payload = msg_data["payload"]
                if "parts" in payload:
                    for part in payload["parts"]:
                        if part["mimeType"] == "text/plain":
                            data = part.get("body", {}).get("data", "")
                            if data:
                                body = base64.urlsafe_b64decode(data).decode(
                                    "utf-8", errors="replace"
                                )
                            break
                elif payload.get("body", {}).get("data"):
                    body = base64.urlsafe_b64decode(payload["body"]["data"]).decode(
                        "utf-8", errors="replace"
                    )

                internal_date = int(msg_data.get("internalDate", 0))
                received_dt = datetime.fromtimestamp(internal_date / 1000)

                emails.append(
                    {
                        "id": msg["id"],
                        "from": headers.get("from", "unknown"),
                        "subject": headers.get("subject", "(no subject)"),
                        "body": body[:500],
                        "received": received_dt.isoformat(),
                        "read": "UNREAD" not in msg_data.get("labelIds", []),
                    }
                )
            except Exception as e:  # noqa: BLE001
                print(f"Error parsing email {msg['id']}: {e}")
                continue

        store_module.append_activity(
            "inbox", f"Fetched {len(emails)} emails from Gmail API"
        )
        return emails

    except HttpError as e:
        if e.resp.status in (401, 403):
            print("Gmail API auth error, clearing credentials")
            store_module.clear_gmail_credentials()
            store_module.set_gmail_auth_mode(False)
        print(f"Gmail API error: {e}")
        return []
    except Exception as e:  # noqa: BLE001
        print(f"Gmail fetch error: {e}")
        return []
