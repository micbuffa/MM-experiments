"""Decode Michel's local MO3 with libopenmpt; never copy music into public/.

Prerequisites: Python 3, libopenmpt 0.8+. On macOS: brew install libopenmpt.
Run from any directory: python3 scripts/prepare-hamsterball-music.py
Song orders come from the original Hamsterball/Jukebox.xml.
"""

import argparse
import ctypes as c
import ctypes.util
import json
from pathlib import Path
import wave

ROOT = Path(__file__).resolve().parents[1]
MUSIC = ROOT / "Hamsterball" / "Music"
RATE = 44100


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--song", choices=["level1", "level2", "level3", "level4", "level5", "level6", "level7", "level8"],
                        help="Render only one local track (level5 = Tower Race, level6 = Up Race, level7 = Neon Race, level8 = Expert Race).")
    args = parser.parse_args()
    library = ctypes.util.find_library("openmpt")
    if not library:
        library = "/opt/homebrew/lib/libopenmpt.dylib"
    lib = c.CDLL(library)

    def api(name, result, arguments):
        function = getattr(lib, "openmpt_module_" + name)
        function.restype = result
        function.argtypes = arguments
        return function

    create = api("create_from_memory", c.c_void_p,
                 [c.c_void_p, c.c_size_t, c.c_void_p, c.c_void_p, c.c_void_p])
    destroy = api("destroy", None, [c.c_void_p])
    select = api("select_subsong", c.c_int, [c.c_void_p, c.c_int])
    count = api("get_num_subsongs", c.c_int, [c.c_void_p])
    order = api("get_current_order", c.c_int, [c.c_void_p])
    duration = api("get_duration_seconds", c.c_double, [c.c_void_p])
    time_at = api("get_time_at_position", c.c_double,
                  [c.c_void_p, c.c_int, c.c_int])
    read = api("read_interleaved_stereo", c.c_size_t,
               [c.c_void_p, c.c_int, c.c_size_t, c.POINTER(c.c_int16)])
    data = (MUSIC / "Music.mo3").read_bytes()
    module = create(data, len(data), None, None, None)
    if not module:
        raise RuntimeError("libopenmpt could not decode Music.mo3")
    try:
        songs = {}
        for index in range(count(module)):
            select(module, index)
            songs[order(module)] = index
        for filename, native_order in [("level1", 0x50), ("level2", 0x26), ("level3", 0x47), ("level4", 0x7F), ("level5", 0x2F), ("level6", 0x8B), ("level7", 0xA8), ("level8", 0x08)]:
            if args.song and filename != args.song:
                continue
            index = songs[native_order]
            select(module, index)
            end = duration(module)
            # Hamsterball restarts at the explicit "No Intro" order in Jukebox.xml,
            # which can differ from the tracker's own restart (Cascade: 7F vs 81).
            native_loop_order = {"level1": 0x50, "level2": 0x28, "level3": 0x47, "level4": 0x81, "level5": 0x2F, "level6": 0x8B, "level7": 0xA8, "level8": 0x09}[filename]
            loop = time_at(module, native_loop_order, 0)
            if not 0 <= loop < end:
                raise RuntimeError("Invalid tracker loop bounds")
            frames = round(end * RATE)
            buffer = (c.c_int16 * (4096 * 2))()
            with wave.open(str(MUSIC / (filename + ".wav")), "wb") as output:
                output.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
                while frames > 0:
                    received = read(module, RATE, min(4096, frames), buffer)
                    if received == 0:
                        raise RuntimeError("Tracker ended before loop boundary")
                    output.writeframes(c.string_at(buffer, received * 4))
                    frames -= received
            (MUSIC / (filename + ".json")).write_text(json.dumps({
                "order": native_order, "loopOrder": native_loop_order, "loopStart": loop, "loopEnd": end,
                "source": "Music.mo3", "decoder": "libopenmpt",
            }) + "\n")
            print(filename, "order", hex(native_order), "loop", loop, end)
    finally:
        destroy(module)


if __name__ == "__main__":
    main()
