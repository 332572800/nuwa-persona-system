from ddgs import DDGS


def search_web(query: str, max_results: int = 5) -> list[dict]:
    """
    Search the web using DuckDuckGo and return formatted results.
    Each result: {"title": str, "body": str, "href": str}
    """
    try:
        results = list(DDGS().text(query, max_results=max_results))
        return [
            {"title": r["title"], "body": r["body"], "href": r["href"]}
            for r in results
        ]
    except Exception as e:
        print(f"  [Search] Error: {e}")
        return []


def format_search_results(results: list[dict]) -> str:
    """Format search results into a text block for the LLM prompt."""
    if not results:
        return ""
    lines = ["【联网搜索结果】"]
    for i, r in enumerate(results, 1):
        lines.append(f"{i}. {r['title']}")
        lines.append(f"   {r['body']}")
        lines.append(f"   来源: {r['href']}")
    return "\n".join(lines)
