#!/bin/bash
# Builds marketing/video/apna-kaarobar-fashion.mp4 from the six screen recordings in ~/Downloads.
set -euo pipefail
cd "$(dirname "$0")"
DL="$HOME/Downloads"
FONT="C\\:/Windows/Fonts/arialbd.ttf"
FONTR="C\\:/Windows/Fonts/arial.ttf"
TEAL=0x0F766E
AMBER=0xF59E0B
mkdir -p parts

card() { # name, big text, small text, seconds
  ffmpeg -y -loglevel error -f lavfi -i "color=c=${TEAL}:s=1920x1080:d=$4:r=25" -vf \
"drawtext=fontfile='${FONT}':text='$2':fontcolor=white:fontsize=96:x=(w-text_w)/2:y=(h-text_h)/2-60,\
drawtext=fontfile='${FONTR}':text='$3':fontcolor=${AMBER}:fontsize=48:x=(w-text_w)/2:y=(h/2)+70" \
    -c:v libx264 -pix_fmt yuv420p "parts/$1.mp4"
}

scene() { # name, gif, step label, headline, point1, point2, point3, speed (pts factor)
  ffmpeg -y -loglevel error -ignore_loop 1 -i "$DL/$2" -vf \
"setpts=$8*PTS,fps=25,scale=1680:-2,pad=1920:1080:120:150:color=0xF4F7F6,\
drawbox=x=0:y=0:w=1920:h=130:color=${TEAL}:t=fill,\
drawtext=fontfile='${FONT}':text='$3':fontcolor=${AMBER}:fontsize=40:x=60:y=44,\
drawtext=fontfile='${FONT}':text='$4':fontcolor=white:fontsize=56:x=330:y=36,\
drawbox=x=0:y=895:w=1920:h=185:color=0x12302C:t=fill,\
drawtext=fontfile='${FONTR}':text='• $5':fontcolor=white:fontsize=38:x=80:y=915,\
drawtext=fontfile='${FONTR}':text='• $6':fontcolor=white:fontsize=38:x=80:y=962,\
drawtext=fontfile='${FONTR}':text='• $7':fontcolor=${AMBER}:fontsize=38:x=80:y=1009" \
    -an -c:v libx264 -pix_fmt yuv420p -r 25 "parts/$1.mp4"
}

card 00-intro "Apna Kaarobar" "Billing, stock and online orders for your fashion shop" 4
scene 01 01-add-product-with-photo.gif "STEP 1" "Add products with photos" \
  "Name, price, buying cost, GST and HSN in one form" "Opening stock and low-stock alert" "Photo shows on bills and your online store" 0.32
scene 02 02-buy-from-supplier-stock-in.gif "STEP 2" "Buy from suppliers, track stock" \
  "What to order - suggestions grouped by supplier" "Goods to come - see late orders" "Tick goods in - stock updates itself" 0.44
scene 03 03-sell-gst-bill.gif "STEP 3" "Sell with a GST bill in seconds" \
  "Tap items, pick size and colour, offers apply" "Cash, UPI, card or udhaar" "GST tax invoice - share on WhatsApp" 0.54
scene 04 04-reports-profit-gst.gif "STEP 4" "Reports that run your shop" \
  "Profit and loss with every expense" "GST to pay and GSTR due dates" "Sales by category and stock statement" 0.69
scene 05 05-customer-browse-and-order.gif "CUSTOMERS" "Customers shop from your store online" \
  "They find your shop and see products with photos" "Add to cart - pick up or home delivery" "Pay at pickup, by UPI or on khata" 0.54
scene 06 06-shop-receives-order.gif "ORDERS" "You get the order instantly" \
  "New orders land in Orders" "Accept, pack and hand over" "Customer follows every step" 0.75
card 99-end "Grow your fashion shop" "apnakaarobar.com  -  Start free today" 5

printf "file 'parts/%s'\n" 00-intro.mp4 01.mp4 02.mp4 03.mp4 04.mp4 05.mp4 06.mp4 99-end.mp4 > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c:v libx264 -pix_fmt yuv420p -movflags +faststart apna-kaarobar-fashion.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 apna-kaarobar-fashion.mp4
