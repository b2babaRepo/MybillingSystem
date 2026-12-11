#!/bin/bash
# Builds marketing/video/fashion/apna-kaarobar-fashion-hindi.mp4: the fashion screen recordings in ~/Downloads,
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

card 00 "Apna Kaarobar" "Billing, stock and online orders for your fashion shop"
scene 01 01-add-product-with-photo.gif "STEP 1" "Add products with photos" \
  "Name, price, buying cost, GST and HSN in one form" "Opening stock and low-stock alert" "Photo shows on bills and your online store"
scene 02 02-buy-from-supplier-stock-in.gif "STEP 2" "Buy from suppliers, track stock" \
  "What to order - suggestions grouped by supplier" "Goods to come - see late orders" "Tick goods in - stock updates itself"
scene 03 03-sell-gst-bill.gif "STEP 3" "Sell with a GST bill in seconds" \
  "Tap items, pick size and colour, offers apply" "Cash, UPI, card or udhaar" "GST tax invoice - share on WhatsApp"
scene 04 04-reports-profit-gst.gif "STEP 4" "Reports that run your shop" \
  "Profit and loss with every expense" "GST to pay and GSTR due dates" "Sales by category and stock statement"
scene 05 05-customer-browse-and-order.gif "CUSTOMERS" "Customers shop from your store online" \
  "They find your shop and see products with photos" "Add to cart - pick up or home delivery" "Pay at pickup, by UPI or on khata"
scene 06 06-shop-receives-order.gif "ORDERS" "You get the order instantly" \
  "New orders land in Orders" "Accept, pack and hand over" "Customer follows every step"
card 99 "Grow your fashion shop" "apnakaarobar.com"

printf "file 'parts/%s.mp4'\n" 00 01 02 03 04 05 06 99 > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart apna-kaarobar-fashion-hindi.mp4
len apna-kaarobar-fashion-hindi.mp4
