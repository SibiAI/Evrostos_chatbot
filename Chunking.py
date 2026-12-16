
import json
from pathlib import Path

PROJECT_FOLDER = Path(__file__).resolve().parent

# Step 1: Read the final cleaned website data

with open(PROJECT_FOLDER / "data" / "evrostos_final_cleaned_data.json", "r", encoding="utf-8") as file:
    website_data = json.load(file)


# Step 2: Set chunk size and overlap

CHUNK_SIZE = 800
CHUNK_OVERLAP = 150


# Step 3: Create a function to split text into chunks

def create_chunks(text, chunk_size, overlap):

    chunks = []

    start = 0

    while start < len(text):

        end = start + chunk_size

        chunk = text[start:end]

        if chunk.strip():
            chunks.append(chunk.strip())

        start += chunk_size - overlap

    return chunks


# Step 4: Process every website page

all_chunks = []

for page in website_data:

    content = page["content"]

    chunks = create_chunks(
        content,
        CHUNK_SIZE,
        CHUNK_OVERLAP
    )

    # Step 5: Store each chunk with its page information

    for index, chunk in enumerate(chunks):

        chunk_data = {
            "chunk_id": len(all_chunks) + 1,
            "source_url": page["url"],
            "page_title": page["title"],
            "chunk_number": index + 1,
            "content": chunk
        }

        all_chunks.append(chunk_data)


# Step 6: Save all chunks into a JSON file

with open(PROJECT_FOLDER / "data" / "evrostos_chunks.json", "w", encoding="utf-8") as file:

    json.dump(
        all_chunks,
        file,
        indent=4,
        ensure_ascii=False
    )


# Step 7: Display results

print("Text chunking completed!")

print("Total website pages:", len(website_data))
print("Total chunks created:", len(all_chunks))

print("\nFirst chunk:")
print(all_chunks[0]["content"])

print("\nSaved as evrostos_chunks.json")
