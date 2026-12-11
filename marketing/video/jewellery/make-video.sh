#!/bin/bash
# Builds marketing/video/jewellery/apna-kaarobar-jewellery.mp4: the jewellery screen recordings in ~/Downloads,
# English captions, and a Hindi voice-over (Microsoft Swara via edge-tts) read from narration.txt.
set -euo pipefail
cd "$(dirname "$0")"
DL="$HOME/Downloads"
FONT="C\\:/Windows/Fonts/arialbd.ttf"
FONTR="C\\:/Windows/Fonts/arial.ttf"
TEAL=0x0F766E
AMBER=0xF59E0B
VOICE=hi-IN-SwaraNeural
mkdir -p parts voice

# 1. Voice: one mp3 per part.
while IFS='|' read -r id text; do
  [ -n "$id" ] || continue
  [ -s "voice/$id.mp3" ] || python -m edge_tts --voice "$VOICE" --rate=+5% --text "$text" --write-media "voice/$id.mp3"
done < narration.txt
len() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }

card() { # id, big text, small text
  local d; d=$(awk "BEGIN{print $(len voice/$1.mp3)+1.0}")
  ffmpeg -y -loglevel error -f lavfi -i "color=c=${TEAL}:s=1920x1080:d=$d:r=25" -i "voice/$1.mp3" -filter_complex \
"[0:v]drawtext=fontfile='${FONT}':text='$2':fontcolor=white:fontsize=96:x=(w-text_w)/2:y=(h-text_h)/2-60,\
drawtext=fontfile='${FONTR}':text='$3':fontcolor=${AMBER}:fontsize=48:x=(w-text_w)/2:y=(h/2)+70[v];[1:a]apad[a]" \
    -map "[v]" -map "[a]" -t "$d" -c:v libx264 -pix_fmt yuv420p -c:a aac -ar 44100 -ac 2 "parts/$1.mp4"
}

scene() { # id, gif, step label, headline, point1, point2, point3
  local gl d f
  gl=$(len "$DL/$2"); d=$(awk "BEGIN{print $(len voice/$1.mp3)+1.2}"); f=$(awk "BEGIN{print $d/$gl}")
  ffmpeg -y -loglevel error -ignore_loop 1 -i "$DL/$2" -i "voice/$1.mp3" -filter_complex \
"[0:v]setpts=$f*PTS,fps=25,scale=1560:-2,pad=1920:1080:180:142:color=0xF4F7F6,\
drawbox=x=0:y=0:w=1920:h=130:color=${TEAL}:t=fill,\
drawtext=fontfile='${FONT}':text='$3':fontcolor=${AMBER}:fontsize=40:x=60:y=44,\
drawtext=fontfile='${FONT}':text='$4':fontcolor=white:fontsize=56:x=330:y=36,\
drawbox=x=0:y=895:w=1920:h=185:color=0x12302C:t=fill,\
drawtext=fontfile='${FONTR}':text='• $5':fontcolor=white:fontsize=38:x=80:y=915,\
drawtext=fontfile='${FONTR}':text='• $6':fontcolor=white:fontsize=38:x=80:y=962,\
drawtext=fontfile='${FONTR}':text='• $7':fontcolor=${AMBER}:fontsize=38:x=80:y=1009[v];[1:a]apad[a]" \
    -map "[v]" -map "[a]" -t "$d" -c:v libx264 -pix_fmt yuv420p -r 25 -c:a aac -ar 44100 -ac 2 "parts/$1.mp4"
}

card 00 "Apna Kaarobar" "Gold rate, tagged stock, bills, girvi and karigar for your jewellery shop"
scene 01 j01-gold-rates.gif "STEP 1" "Set the gold and silver rate daily" \
  "Enter 24K and 22K - other karats are worked out" "Separate buying rate for old gold" "Every bill uses the rate of the day"
scene 02 j02-add-tagged-piece.gif "STEP 2" "Tagged stock, piece by piece" \
  "Karat, gross weight, wastage and making" "Hallmark charge, HUID and tray" "Gold stock in grams updates itself"
scene 03 j03-bill-old-gold.gif "STEP 3" "Bill by tag, with old gold exchange" \
  "Type the tag - rate, wastage, making, 3% GST" "Old gold - weight and test, value comes off" "Tax invoice with HUID - share on WhatsApp"
scene 04 j04-repairs-schemes-girvi-karigar.gif "MORE" "Repairs, schemes, girvi and karigar" \
  "Orders and repairs with advances" "Gold savings schemes and girvi loans" "Gold given to karigars, tracked in grams"
scene 05 j05-reports.gif "REPORTS" "Know your gold at a glance" \
  "Stock by karat - fine gold and silver" "Stock value at the rate of the day" "GST to pay and return due dates"
scene 06 j06-customer-gold-rate.gif "CUSTOMERS" "Customers see your rate live" \
  "Gold and silver rate of the day on their phone" "Pick up or delivery options" "They stay connected to your shop"
card 99 "Apna Kaarobar" "Make your jewellery shop digital - apnakaarobar.com"

printf "file 'parts/%s.mp4'\n" 00 01 02 03 04 05 06 99 > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart apna-kaarobar-jewellery.mp4
len apna-kaarobar-jewellery.mp4
