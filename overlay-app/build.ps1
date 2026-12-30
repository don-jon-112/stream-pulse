# Build aplikasi overlay dan salin hasilnya ke folder unduhan. Butuh Rust (cargo).
cargo build --release --manifest-path "$PSScriptRoot\Cargo.toml"
if ($LASTEXITCODE) { exit $LASTEXITCODE }
Copy-Item "$PSScriptRoot\target\release\streampulse-overlay.exe" "$PSScriptRoot\..\public\downloads\StreamPulseOverlay.exe" -Force
