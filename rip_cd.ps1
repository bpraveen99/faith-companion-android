$vlcPath = "C:\Program Files\VideoLAN\VLC\vlc.exe"
$outputDir = "C:\Users\DELL\Music"
$driveLetter = "E:"

for ($i = 1; $i -le 8; $i++) {
    $trackNum = "{0:D2}" -f $i
    $outputPath = Join-Path $outputDir "Track$trackNum.mp3"
    Write-Host "Ripping Track $i to $outputPath..."

    $vlcArgs = @(
        "-I", "dummy",
        "cdda:///$driveLetter/",
        "--cdda-track=$i",
        ":sout=#transcode{vcodec=mp3,ab=192,channels=2,samplerate=44100}:std{access=file,mux=raw,dst='$outputPath'}",
        "vlc://quit"
    )

    Start-Process -FilePath $vlcPath -ArgumentList $vlcArgs -Wait
}
Write-Host "Ripping complete."
