import asyncio
from app.main import serve_home, fetch_info, VideoInfoRequest
from app.downloader import (
    format_duration, 
    sanitize_filename, 
    is_valid_youtube_url, 
    is_playlist_url,
    get_ffmpeg_path,
    get_node_path
)
from fastapi import HTTPException

async def run_tests():
    print("--- 1. Test page d'accueil ---")
    home_resp = await serve_home()
    assert home_resp.status_code == 200
    assert "TubeStream" in home_resp.body.decode("utf-8")
    print("Test 1 - serve_home: OK")

    print("\n--- 2. Test détection et validation des URLs ---")
    assert is_valid_youtube_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    assert is_valid_youtube_url("https://music.youtube.com/watch?v=dQw4w9WgXcQ")
    assert is_valid_youtube_url("https://youtu.be/dQw4w9WgXcQ")
    assert is_valid_youtube_url("https://www.youtube.com/shorts/dQw4w9WgXcQ")
    assert is_valid_youtube_url("https://www.youtube.com/playlist?list=PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i")
    assert not is_valid_youtube_url("https://notyoutube.com/abc")
    print("Test 2 - is_valid_youtube_url: OK")

    print("\n--- 3. Test détection de playlist ---")
    assert is_playlist_url("https://www.youtube.com/playlist?list=PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i")
    assert is_playlist_url("https://music.youtube.com/playlist?list=PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i")
    assert not is_playlist_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    print("Test 3 - is_playlist_url: OK")

    print("\n--- 4. Test rejet URL invalide via API ---")
    try:
        await fetch_info(VideoInfoRequest(url="https://notyoutube.com/abc"))
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        print(f"Test 4 - invalid URL rejection: OK ({e.detail})")

    print("\n--- 5. Test FFmpeg et Node.js ---")
    ffmpeg = get_ffmpeg_path()
    assert ffmpeg is not None, "FFmpeg should be detected (bundled or via imageio_ffmpeg)"
    print(f"Test 5a - FFmpeg detected: OK ({ffmpeg})")

    node = get_node_path()
    print(f"Test 5b - Node.js detected: {node}")

    print("\n--- 6. Test fonctions utilitaires ---")
    assert format_duration(65) == "01:05"
    assert format_duration(3665) == "01:01:05"
    assert sanitize_filename('video/with:illegal*chars?.mp4') == "videowithillegalchars.mp4"
    print("Test 6 - helper functions: OK")

    print("\n>>> TOUS LES TESTS UNITAIRES SONT VALIDÉS AVEC SUCCÈS ! <<<")

if __name__ == "__main__":
    asyncio.run(run_tests())
