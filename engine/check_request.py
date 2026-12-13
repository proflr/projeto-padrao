import json

with open("solve_request.json", "r", encoding="utf-8") as f:
    data = json.load(f)

print(f"Ambientes: {len(data['environments'])}")
for e in data['environments']:
    print(f"  {e['name']}: disciplines={len(e['discipline_ids'])}, teachers={len(e['teacher_ids'])}, classes={len(e['class_ids'])}")

print()
print("Disciplinas que exigem ambiente:")
for d in data['disciplines']:
    if d['requires_environment']:
        print(f"  {d['name']} (id={d['id'][:8]}...)")

print()
red_env = [e for e in data['environments'] if 'Redação' in e['name']]
if red_env:
    red_env = red_env[0]
    red_disc = [d for d in data['disciplines'] if d['name'] == 'Redação'][0]
    print(f"Redação ID: {red_disc['id'][:8]}...")
    print(f"Laboratório de Redação discipline_ids: {[x[:8] for x in red_env['discipline_ids']]}")
    print(f"Redação está no lab? {red_disc['id'] in red_env['discipline_ids']}")
    print(f"Primeira classe ID: {data['classes'][0]['id'][:8]}...")
    print(f"Lab Redação class_ids tem a classe? {data['classes'][0]['id'] in red_env['class_ids']}")
