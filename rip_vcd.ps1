$vlcPath = "C:\Program Files\VideoLAN\VLC\vlc.exe"
$outputDir = "C:\Users\DELL\Music"
$sourceDir = "E:\MPEGAV"

for ($i = 11; $i -le 15; $i++) {
    $trackNum = "{0:D2}" -f $i
    $sourceFile = Join-Path $sourceDir "AVSEQ$trackNum.DAT"
    $outputPath = Join-Path $outputDir "Track$trackNum.mp3"
    
    if (Test-Path $sourceFile) {
        Write-Host "Ripping $sourceFile to $outputPath..."

        $vlcArgs = @(
            "-I", "dummy",
            $sourceFile,
            ":sout=#transcode{vcodec=mp3,ab=192,channels=2,samplerate=44100}:std{access=file,mux=raw,dst='$outputPath'}",
            "vlc://quit"
        )

        Start-Process -FilePath $vlcPath -ArgumentList $vlcArgs -Wait
    } else {
        Write-Host "Source file $sourceFile not found."
    }
}
Write-Host "VCD Ripping complete."
