import sys
import os

print("Python version:", sys.version)
print("Current working directory:", os.getcwd())
print("sys.path:", sys.path)

try:
    # Attempt to import the test module
    import api_tests.test_api as test_api
    print("Successfully imported api_tests.test_api!")
    print("Attributes in api_tests.test_api:")
    test_funcs = [attr for attr in dir(test_api) if attr.startswith("test_")]
    print("Test functions found in module:", test_funcs)
except Exception as e:
    print("Failed to import api_tests.test_api!")
    import traceback
    traceback.print_exc()

print("\n--- Programmatic Pytest Collection Diagnostic ---")
try:
    import pytest
    class DiagnosticPlugin:
        def pytest_collectreport(self, report):
            print(f"CollectReport: nodeid={report.nodeid}, failed={report.failed}")
            if report.failed:
                print("Error during collection:", report.longrepr)
        
        def pytest_itemcollected(self, item):
            print(f"ItemCollected: {item.nodeid} ({item.name})")

    print("Running pytest collection...")
    pytest.main(["api_tests/test_api.py", "--collect-only", "-s"], plugins=[DiagnosticPlugin()])
except Exception as e:
    print("Failed to run pytest.main:")
    import traceback
    traceback.print_exc()
