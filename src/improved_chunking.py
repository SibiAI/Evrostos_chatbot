
import json
import re
from pathlib import Path

PROJECT_FOLDER = Path(__file__).resolve().parent.parent

# Configuration
INPUT_FILE = PROJECT_FOLDER / "data" / "evrostos_final_cleaned_data.json"
OUTPUT_FILE = PROJECT_FOLDER / "data" / "evrostos_chunks.json"

CHUNK_SIZE = 800
CHUNK_OVERLAP = 150


# STEP 1: Split paragraphs into sentences
def split_into_sentences(text):

    paragraphs = text.split("\n\n")
    sentences = []

    for paragraph in paragraphs:

        paragraph = paragraph.strip()

        if not paragraph:
            continue

        # Split at sentence-ending punctuation
        parts = re.split(r'(?<=[.!?])\s+', paragraph)

        for part in parts:
            part = part.strip()

            if part:
                sentences.append(part)

    return sentences


# STEP 2: Handle sentences longer than chunk size
def split_long_sentences(sentences):

    final_sentences = []

    for sentence in sentences:

        if len(sentence) <= CHUNK_SIZE:
            final_sentences.append(sentence)

        else:
            words = sentence.split()
            current_part = ""

            for word in words:

                if len(current_part) + len(word) + 1 <= CHUNK_SIZE:
                    current_part += (" " if current_part else "") + word

                else:
                    if current_part:
                        final_sentences.append(current_part)

                    current_part = word

            if current_part:
                final_sentences.append(current_part)

    return final_sentences


# STEP 3: Create chunks with overlap
def create_chunks(sentences):

    chunks = []
    start = 0

    while start < len(sentences):

        current_chunk = []
        current_length = 0
        end = start

        while end < len(sentences):

            sentence = sentences[end]
            extra_length = len(sentence) + (2 if current_chunk else 0)

            if current_chunk and current_length + extra_length > CHUNK_SIZE:
                break

            current_chunk.append(sentence)
            current_length += extra_length
            end += 1

        chunks.append("\n\n".join(current_chunk))

        if end >= len(sentences):
            break

        # Preserve approximately 150 characters as overlap
        next_start = end
        overlap_length = 0

        while next_start > start:
            previous_sentence = sentences[next_start - 1]

            if overlap_length + len(previous_sentence) > CHUNK_OVERLAP:
                break

            overlap_length += len(previous_sentence)
            next_start -= 1

        # Ensure the loop always moves forward
        if next_start <= start:
            next_start = end

        start = next_start

    return chunks


# STEP 4: Load cleaned website data
with open(INPUT_FILE, "r", encoding="utf-8") as file:
    website_data = json.load(file)


all_chunks = []
chunk_id = 0


# STEP 5: Process every webpage
for page in website_data:

    url = page["url"]
    title = page["title"]
    content = page["content"]

    sentences = split_into_sentences(content)

    sentences = split_long_sentences(sentences)

    page_chunks = create_chunks(sentences)

    for number, chunk in enumerate(page_chunks, start=1):

        all_chunks.append({
            "chunk_id": chunk_id,
            "source_url": url,
            "page_title": title,
            "chunk_number": number,
            "content": chunk
        })

        chunk_id += 1


# STEP 6: Save chunks
with open(OUTPUT_FILE, "w", encoding="utf-8") as file:
    json.dump(all_chunks, file, indent=4, ensure_ascii=False)


# STEP 7: Display results
print("Chunking completed successfully!")
print("Total webpages:", len(website_data))
print("Total chunks:", len(all_chunks))

print("\nFirst 3 chunks:\n")

for chunk in all_chunks[:3]:

    print("Chunk ID:", chunk["chunk_id"])
    print("Page:", chunk["page_title"])
    print("Content:", chunk["content"])
    print("-" * 60)
