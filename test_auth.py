import requests

BASE_URL = "http://localhost:8000"

def test_auth():
    print("--- Testing Registration ---")
    reg_payload = {
        "email": "test@smarthire.ai",
        "password": "Password123!",
        "full_name": "Test User",
        "role": "candidate"
    }
    r = requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload)
    print("Reg Status:", r.status_code)
    print("Reg Resp:", r.text)

    if r.status_code in [200, 201]:
        print("\n--- Testing Login (Email) ---")
        login_payload = {
            "email": "test@smarthire.ai",
            "password": "Password123!"
        }
        r2 = requests.post(f"{BASE_URL}/api/auth/login", json=login_payload)
        print("Login Status:", r2.status_code)
        print("Login Resp:", r2.text)

        print("\n--- Testing Login (SmartHire ID) ---")
        public_id = r.json().get("public_id")
        if public_id:
            login_payload_2 = {
                "email": public_id,
                "password": "Password123!"
            }
            r3 = requests.post(f"{BASE_URL}/api/auth/login", json=login_payload_2)
            print("ID Login Status:", r3.status_code)
            print("ID Login Resp:", r3.text)

if __name__ == "__main__":
    test_auth()
