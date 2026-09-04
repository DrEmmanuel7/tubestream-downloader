import asyncio
from app.main import serve_home, fetch_info, VideoInfoRequest
from fastapi import HTTPException

async def run_tests():
    # Test 1: Home page response
    home_resp = await serve_home()
    assert home_resp.status_code == 200
    assert "TubeStream" in home_resp.body.decode("utf-8")
    print("Test 1 - serve_home: OK")

    # Test 2: Invalid URL rejection
    try:
        await fetch_info(VideoInfoRequest(url="https://notyoutube.com/abc"))
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        print(f"Test 2 - invalid URL rejection: OK ({e.detail})")

    # Test 3: Downloader helper functions
    from app.downloader import format_duration, sanitize_filename
    assert format_duration(65) == "01:05"
    assert format_duration(3665) == "01:01:05"
    assert sanitize_filename('video/with:illegal*chars?.mp4') == "videowithillegalchars.mp4"
    print("Test 3 - helper functions: OK")

    print("\n>>> ALL TESTS COMPLETED SUCCESSFULLY! <<<")

if __name__ == "__main__":
    asyncio.run(run_tests())
