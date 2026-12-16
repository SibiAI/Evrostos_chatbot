from pathlib import Path
from dotenv import dotenv_values

env_path = Path(".env")

print("File exists:", env_path.exists())

values = dotenv_values(env_path)

print("Variables detected:", list(values.keys()))
print("GROQ_API_KEY detected:", bool(values.get("GROQ_API_KEY")))