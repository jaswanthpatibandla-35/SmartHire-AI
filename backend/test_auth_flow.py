import requests
import json
import time

BASE_URL = "http://127.0.0.1:8000"
API_AUTH = f"{BASE_URL}/api/auth"

print("=======================================")
print("SmartHire AI - Authentication Tests")
print("=======================================\n")

# Wait for server to boot
time.sleep(2)

def print_res(name, res):
    if res.status_code in [200, 201]:
        print(f"SUCCESS {name} ({res.status_code})")
        return res.json()
    else:
        print(f"FAILED {name} ({res.status_code}) - {res.text}")
        return None

candidate_email = f"test_can_{int(time.time())}@example.com"
recruiter_email = f"test_rec_{int(time.time())}@example.com"
password = "Password123!"
candidate_id = ""
recruiter_id = ""

# 1. Register Candidate
can_payload = {
    "email": candidate_email,
    "password": password,
    "full_name": "Candidate Test",
    "role": "candidate"
}
res = requests.post(f"{API_AUTH}/register", json=can_payload)
data = print_res("Register Candidate", res)
if data:
    candidate_id = data["public_id"]

# 2. Register Recruiter
rec_payload = {
    "email": recruiter_email,
    "password": password,
    "full_name": "Recruiter Test",
    "role": "recruiter"
}
res = requests.post(f"{API_AUTH}/register", json=rec_payload)
data = print_res("Register Recruiter", res)
if data:
    recruiter_id = data["public_id"]

# 3. Duplicate Email
res = requests.post(f"{API_AUTH}/register", json=can_payload)
if res.status_code == 409:
    print("SUCCESS Duplicate Email (Expected 409)")
else:
    print(f"FAILED Duplicate Email - {res.status_code} {res.text}")

# 4. Wrong Password
res = requests.post(f"{API_AUTH}/login", json={"email": candidate_email, "password": "WrongPassword!"})
if res.status_code == 401:
    print("SUCCESS Wrong Password (Expected 401)")
else:
    print(f"FAILED Wrong Password - {res.status_code} {res.text}")

# 5. Email Login (Correct Password)
res = requests.post(f"{API_AUTH}/login", json={"email": candidate_email, "password": password})
data = print_res("Email Login", res)
candidate_token = data["access_token"] if data else None

# 6. SmartHire ID Login
if candidate_id:
    res = requests.post(f"{API_AUTH}/login", json={"email": candidate_id, "password": password})
    print_res("SmartHire ID Login", res)
else:
    print("SKIPPED SmartHire ID Login (No candidate_id)")

# 7. JWT Validation (GET /me)
if candidate_token:
    headers = {"Authorization": f"Bearer {candidate_token}"}
    res = requests.get(f"{API_AUTH}/me", headers=headers)
    data = print_res("JWT Validation (/me)", res)
    if data and data["email"] == candidate_email:
        print("SUCCESS JWT Validation matched email.")
else:
    print("SKIPPED JWT Validation (No token)")

print("\nAll tests completed.")
