
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from urllib.parse import urlparse
import json
import time
import urllib.robotparser

# --------------------------------
# 1. Website configuration
# --------------------------------

WEBSITE = "https://evrostoshealth.com/"
SITEMAP_URL = WEBSITE + "sitemap.xml"

HEADERS = {
    "User-Agent": "EvrostosRAGBot/1.0"
}

session = requests.Session()
session.headers.update(HEADERS)


# --------------------------------
# 2. Read robots.txt
# --------------------------------

robots_url = WEBSITE + "robots.txt"

robots = urllib.robotparser.RobotFileParser()
robots_response = session.get(robots_url, timeout=20)
robots_response.raise_for_status()

robots.parse(robots_response.text.splitlines())

print("Robots.txt loaded successfully")


# --------------------------------
# 3. Extract URLs from sitemap
# --------------------------------

def get_sitemap_urls(sitemap_url):

    response = session.get(sitemap_url, timeout=20)
    response.raise_for_status()

    root = ET.fromstring(response.content)

    urls = []

    # Identify XML tag without namespace
    tag = root.tag.split("}")[-1]

    # If sitemap contains other sitemaps
    if tag == "sitemapindex":

        for sitemap in root:

            for child in sitemap:

                if child.tag.endswith("loc"):
                    child_url = child.text.strip()

                    urls.extend(get_sitemap_urls(child_url))

    # If sitemap contains webpage URLs
    elif tag == "urlset":

        for page in root:

            for child in page:

                if child.tag.endswith("loc"):
                    urls.append(child.text.strip())

    return urls


# --------------------------------
# 4. Crawl individual webpages
# --------------------------------

def crawl_page(url):

    try:

        # Check robots.txt permission
        if not robots.can_fetch("EvrostosRAGBot", url):
            print("Blocked by robots.txt:", url)
            return None

        response = session.get(url, timeout=20)

        print("Status:", response.status_code, "|", url)

        response.raise_for_status()

        # Only process HTML pages
        content_type = response.headers.get("Content-Type", "")

        if "text/html" not in content_type.lower():
            print("Skipping non-HTML page:", url)
            return None

        # Parse HTML
        soup = BeautifulSoup(response.text, "html.parser")

        # Remove unnecessary elements
        for element in soup(["script", "style", "noscript", "svg"]):
            element.decompose()

        # Extract title
        title = ""

        if soup.title:
            title = soup.title.get_text(strip=True)

        # Extract meta description
        description = ""

        meta = soup.find("meta", attrs={"name": "description"})

        if meta:
            description = meta.get("content", "")

        # Extract headings
        headings = []

        for heading in soup.find_all(["h1", "h2", "h3"]):
            headings.append(heading.get_text(" ", strip=True))

        # Extract paragraphs
        paragraphs = []

        for paragraph in soup.find_all("p"):
            text = paragraph.get_text(" ", strip=True)

            if text:
                paragraphs.append(text)

        # Extract all page text
        page_text = soup.get_text(" ", strip=True)

        # Extract links
        links = []

        for link in soup.find_all("a", href=True):
            links.append(link["href"])

        # Return collected details
        return {
            "url": url,
            "status_code": response.status_code,
            "title": title,
            "description": description,
            "headings": headings,
            "paragraphs": paragraphs,
            "content": page_text,
            "links": links
        }

    except requests.RequestException as error:

        print("Request error:", url, error)
        return None


# --------------------------------
# 5. Crawl the whole sitemap
# --------------------------------

page_urls = get_sitemap_urls(SITEMAP_URL)

# Keep only URLs from our website
domain = urlparse(WEBSITE).netloc

page_urls = [
    url for url in dict.fromkeys(page_urls)
    if urlparse(url).netloc == domain
]

print("\nTotal URLs discovered:", len(page_urls))

all_pages = []

for number, url in enumerate(page_urls, start=1):

    print(f"\nCrawling page {number}/{len(page_urls)}")

    page_data = crawl_page(url)

    if page_data:
        all_pages.append(page_data)

    # Avoid sending requests too quickly
    time.sleep(1)


# --------------------------------
# 6. Save results into JSON
# --------------------------------

with open("evrostos_website_data.json", "w", encoding="utf-8") as file:

    json.dump(
        all_pages,
        file,
        indent=4,
        ensure_ascii=False
    )


# --------------------------------
# 7. Display final summary
# --------------------------------

print("\n========== CRAWLING SUMMARY ==========")

print("Total URLs discovered:", len(page_urls))
print("Successfully crawled:", len(all_pages))
print("Failed or skipped:", len(page_urls) - len(all_pages))

print("\nData saved in evrostos_website_data.json")

print("======================================")
