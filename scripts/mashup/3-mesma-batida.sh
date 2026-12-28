n=$1; b=$(python3 -c "import json;print(130/json.load(open('st/$n.json'))['bpm'])")
ffmpeg -nostdin -v error -y -i st/$n-v.wav -af "rubberband=tempo=$b:pitchq=quality:formant=preserved" -ar 44100 -c:a pcm_f32le g/$n-v.wav
ffmpeg -nostdin -v error -y -i st/$n-i.wav -af "rubberband=tempo=$b:pitchq=quality" -ar 44100 -c:a pcm_f32le g/$n-i.wav
