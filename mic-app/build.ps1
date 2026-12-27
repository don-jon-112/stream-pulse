# Build PNGTuberMic.exe dengan compiler bawaan Windows (.NET Framework 4), tanpa install apa pun.
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ "/out:$PSScriptRoot\..\public\downloads\PNGTuberMic.exe" `
  /r:System.Windows.Forms.dll /r:System.Drawing.dll "$PSScriptRoot\PngTuberMic.cs"
exit $LASTEXITCODE
