Background music (V343)
Put the songs here (mp3, ogg, wav, m4a) and list them in playlist.json:
{ "tracks": [ { "file": "song1.mp3", "title": "Main theme", "places": [] }, { "file": "song2.mp3", "title": "City night", "places": ["omnicity"], "gain": 0.8 } ] }
places: the contexts where the song may play (lobby, workstation, omnicity, omnimus, ceo). Empty means everywhere. gain: 0.2 to 1, a per-song level.
Volume starts at 42%. It needs a tap or key press first (browsers block sound until then).
