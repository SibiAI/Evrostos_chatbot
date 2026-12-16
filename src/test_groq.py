
import os
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq

if __package__:
    from .groq_generation import GroqGenerationError, generate_text
else:
    from groq_generation import GroqGenerationError, generate_text

# Find the main project folder
project_folder = Path(__file__).resolve().parent.parent

# Load the .env file
env_path = project_folder / ".env"
load_dotenv(dotenv_path=env_path)

# Get API key
api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("Groq API key not found. Check your .env file.")

# Initialize Groq client
client = Groq(api_key=api_key, timeout=30.0, max_retries=0)
model = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

# Send a test question to the LLM
try:
    answer = generate_text(
        client=client,
        model=model,
        messages=[
            {
                "role": "user",
                "content": "Explain Remote Patient Monitoring in simple words.",
            }
        ],
        temperature=0.3,
        max_tokens=300,
    )
except GroqGenerationError as exc:
    raise SystemExit(
        f"Groq test failed ({exc.kind}) for configured model {model}."
    ) from None

# Display the response
print("\nGROQ RESPONSE:\n")
print(answer)
