
import requests
import xml.etree.ElementTree as ET

sitemap_url = "https://evrostoshealth.com/sitemap.xml"

def get_sitemap_urls(url):
    response = requests.get(url, timeout=20)
    response.raise_for_status()

    root = ET.fromstring(response.content)

    urls = []

    # Check whether this is a sitemap index
    if root.tag.endswith("sitemapindex"):

        for element in root.iter():
            if element.tag.endswith("loc"):
                child_sitemap = element.text.strip()
                urls.extend(get_sitemap_urls(child_sitemap))

    # Otherwise, read normal page URLs
    elif root.tag.endswith("urlset"):

        for element in root.iter():
            if element.tag.endswith("loc"):
                urls.append(element.text.strip())

    return urls


try:
    page_urls = get_sitemap_urls(sitemap_url)

    # Remove duplicate URLs
    page_urls = list(dict.fromkeys(page_urls))

    print("Total URLs found:", len(page_urls))
    print("\nWebsite pages:\n")

    for number, url in enumerate(page_urls, start=1):
        print(number, url)

except Exception as error:
    print("Something went wrong:", error)
