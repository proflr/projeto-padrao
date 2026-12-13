import json
import urllib.request

with open("solve_request.json", "r", encoding="utf-8") as f:
    data = json.load(f)

req = urllib.request.Request(
    "http://127.0.0.1:8000/solve",
    data=json.dumps(data).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(req, timeout=120) as resp:
    result = json.loads(resp.read().decode("utf-8"))

with open("solve_result.json", "w", encoding="utf-8") as f:
    json.dump(result, f, ensure_ascii=False, indent=2)

print("Resultado salvo em solve_result.json")
print("Status:", result["status"])
print("Aulas:", len(result["lessons"]))
print("Planejamentos:", len(result["planning"]))
