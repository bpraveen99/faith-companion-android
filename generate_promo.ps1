$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
$input = "D:\Downloads\screen-20260612-143349-1781254784278.mp4"

Write-Host "Extracting Clip 1..."
ffmpeg -y -ss 00:00:00 -t 9 -i $input -vf "drawtext=fontfile='/Windows/Fonts/arialbd.ttf':text='Your Ultimate Faith Companion':fontcolor=white:fontsize=90:box=1:boxcolor=black@0.6:boxborderw=20:x=(w-text_w)/2:y=(h-text_h)/2" -c:v libx264 -preset fast -pix_fmt yuv420p clip1.mp4

Write-Host "Extracting Clip 2..."
ffmpeg -y -ss 00:00:30 -t 9 -i $input -vf "drawtext=fontfile='/Windows/Fonts/arialbd.ttf':text='Thousands of Songs & Lyrics':fontcolor=white:fontsize=80:box=1:boxcolor=black@0.6:boxborderw=20:x=(w-text_w)/2:y=(h-text_h)/2" -c:v libx264 -preset fast -pix_fmt yuv420p clip2.mp4

Write-Host "Extracting Clip 3..."
ffmpeg -y -ss 00:01:10 -t 9 -i $input -vf "drawtext=fontfile='/Windows/Fonts/arialbd.ttf':text='Daily Bread & Devotionals':fontcolor=white:fontsize=90:box=1:boxcolor=black@0.6:boxborderw=20:x=(w-text_w)/2:y=(h-text_h)/2" -c:v libx264 -preset fast -pix_fmt yuv420p clip3.mp4

Write-Host "Extracting Clip 4..."
ffmpeg -y -ss 00:02:00 -t 9 -i $input -vf "drawtext=fontfile='/Windows/Fonts/arialbd.ttf':text='Build Your Daily Streak':fontcolor=white:fontsize=90:box=1:boxcolor=black@0.6:boxborderw=20:x=(w-text_w)/2:y=(h-text_h)/2" -c:v libx264 -preset fast -pix_fmt yuv420p clip4.mp4

Write-Host "Extracting Clip 5..."
ffmpeg -y -ss 00:03:30 -t 9 -i $input -vf "drawtext=fontfile='/Windows/Fonts/arialbd.ttf':text='Download Now!':fontcolor=white:fontsize=120:box=1:boxcolor=black@0.6:boxborderw=20:x=(w-text_w)/2:y=(h-text_h)/2" -c:v libx264 -preset fast -pix_fmt yuv420p clip5.mp4

Write-Host "Creating Concat File..."
"file 'clip1.mp4'`nfile 'clip2.mp4'`nfile 'clip3.mp4'`nfile 'clip4.mp4'`nfile 'clip5.mp4'" | Set-Content mylist.txt

Write-Host "Concatenating Clips..."
ffmpeg -y -f concat -safe 0 -i mylist.txt -c copy PlayStore_Promo.mp4

Write-Host "Cleaning up..."
Remove-Item clip1.mp4, clip2.mp4, clip3.mp4, clip4.mp4, clip5.mp4, mylist.txt

Write-Host "Done! Video saved as PlayStore_Promo.mp4"
