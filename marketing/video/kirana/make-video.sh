#!/bin/bash
# Builds marketing/video/kirana/apna-kaarobar-kirana.mp4: the Kirana screen recordings in ~/Downloads,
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
"[0:v]setpts=$f*PTS,fps=25,scale=1680:-2,pad=1920:1080:120:150:color=0xF4F7F6,\
drawbox=x=0:y=0:w=1920:h=130:color=${TEAL}:t=fill,\
drawtext=fontfile='${FONT}':text='$3':fontcolor=${AMBER}:fontsize=40:x=60:y=44,\
drawtext=fontfile='${FONT}':text='$4':fontcolor=white:fontsize=56:x=330:y=36,\
drawbox=x=0:y=895:w=1920:h=185:color=0x12302C:t=fill,\
drawtext=fontfile='${FONTR}':text='• $5':fontcolor=white:fontsize=38:x=80:y=915,\
drawtext=fontfile='${FONTR}':text='• $6':fontcolor=white:fontsize=38:x=80:y=962,\
drawtext=fontfile='${FONTR}':text='• $7':fontcolor=${AMBER}:fontsize=38:x=80:y=1009[v];[1:a]apad[a]" \
    -map "[v]" -map "[a]" -t "$d" -c:v libx264 -pix_fmt yuv420p -r 25 -c:a aac -ar 44100 -ac 2 "parts/$1.mp4"
}

card 00 "Apna Kaarobar" "Bills, khata, stock and online orders for your kirana shop"
scene 01 k01-add-product.gif "STEP 1" "Add items with photos" \
  "Price, buying cost, GST and HSN in one form" "Opening stock and low-stock alert" "Photo shows on bills and your online store"
scene 02 k02-supplier-bill-stock.gif "STEP 2" "Buy from your wholesaler" \
  "Add the supplier and enter their bill" "Stock goes up the moment you save" "What you owe each supplier is tracked"
scene 03 k03-bill-loose-udhaar-khata.gif "STEP 3" "Bill in seconds, even on udhaar" \
  "Tap items - loose goods by weight, like 2.5 kg" "Credit puts the bill on the customer khata" "Every entry shows in their khata"
scene 04 k04-reports.gif "STEP 4" "Know your shop at a glance" \
  "Today - sales, cash, UPI and udhaar" "Profit and loss, GST report" "Stock statement with value"
scene 05 k05-customer-khata-order.gif "CUSTOMERS" "Customers see their khata and order" \
  "They see what they owe your shop" "Browse items with photos, add to cart" "Pay at pickup, by UPI or on khata"
card 99 "Apna Kaarobar" "Make your shop digital - apnakaarobar.com"

printf "file 'parts/%s.mp4'\n" 00 01 02 03 04 05 99 > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart apna-kaarobar-kirana.mp4
len apna-kaarobar-kirana.mp4
