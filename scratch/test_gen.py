import os
from google import genai
from dotenv import load_dotenv

load_dotenv(dotenv_path="backend/.env")
api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key)

try:
    print("Testing gemini-2.5-flash...")
    resp_flash = client.models.generate_content(
        model="gemini-2.5-flash",
        contents="Hi, say hello!"
    )
    print("Flash response:", resp_flash.text)

    print("\nTesting gemini-2.5-pro...")
    resp_pro = client.models.generate_content(
        model="gemini-2.5-pro",
        contents="Hi, say hello!"
    )
    print("Pro response:", resp_pro.text)

except Exception as e:
    print("Error:", e)
