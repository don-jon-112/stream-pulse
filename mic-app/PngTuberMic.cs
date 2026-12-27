// PNGTuber Mic: mendengar mikrofon lalu mengirim status bicara/diam ke StreamPulse.
// Sengaja tanpa dependensi (WinForms + winmm bawaan Windows) supaya ringan. Sintaks C# 5,
// karena dibuild dengan compiler bawaan .NET Framework (lihat build.ps1).
using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.WebSockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

// Sambungan Socket.IO seperlunya: cukup untuk satu event "png_talk"
class Link
{
    public volatile string Status = "Menyambung...";
    readonly string micKey;
    readonly Uri uri;
    readonly SemaphoreSlim sending = new SemaphoreSlim(1, 1);
    readonly CancellationTokenSource stop = new CancellationTokenSource();
    volatile ClientWebSocket socket;
    volatile bool talking;

    public Link(string server, string key)
    {
        micKey = key;
        var builder = new UriBuilder(server);
        builder.Scheme = builder.Scheme == "https" ? "wss" : "ws";
        builder.Path = "/socket.io/";
        builder.Query = "EIO=4&transport=websocket";
        uri = builder.Uri;
        Task.Run(() => Run());
    }

    public void Close()
    {
        stop.Cancel();
        var current = socket;
        if (current != null) current.Abort(); // server menutup mulut avatar saat koneksi putus
    }

    public void Talk(bool value)
    {
        talking = value;
        var current = socket;
        if (current != null) Task.Run(() => SendTalk(current, "42"));
    }

    async Task Send(ClientWebSocket target, Func<string> message)
    {
        await sending.WaitAsync();
        try
        {
            var bytes = Encoding.UTF8.GetBytes(message());
            await target.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, stop.Token);
        }
        catch (Exception) { target.Abort(); }
        finally { sending.Release(); }
    }

    // Nilai dibaca saat giliran kirim, jadi yang terakhir selalu menang
    Task SendTalk(ClientWebSocket target, string prefix)
    {
        return Send(target, () => prefix + "[\"png_talk\",{\"micKey\":\"" + micKey + "\",\"talking\":" + (talking ? "true" : "false") + "}]");
    }

    async Task Run()
    {
        var buffer = new byte[4096];
        while (!stop.IsCancellationRequested)
        {
            try
            {
                using (var client = new ClientWebSocket())
                {
                    await client.ConnectAsync(uri, stop.Token);
                    var head = new StringBuilder();
                    while (client.State == WebSocketState.Open)
                    {
                        var part = await client.ReceiveAsync(new ArraySegment<byte>(buffer), stop.Token);
                        if (part.MessageType == WebSocketMessageType.Close) break;
                        // Hanya awal pesan yang diperlukan; isi event lain dari server dibuang
                        if (head.Length < 32) head.Append(Encoding.UTF8.GetString(buffer, 0, Math.Min(part.Count, 32)));
                        if (!part.EndOfMessage) continue;
                        var message = head.ToString();
                        head.Clear();
                        if (message.StartsWith("0")) await Send(client, () => "40");
                        else if (message == "2") await Send(client, () => "3");
                        else if (message.StartsWith("40")) { await SendTalk(client, "421"); Status = "Menunggu server..."; }
                        else if (message.StartsWith("431[true]")) { socket = client; Status = "Tersambung"; await SendTalk(client, "42"); }
                        else if (message.StartsWith("431[false]")) Status = "Kode ditolak server. Tempel ulang kodenya.";
                        else if (message.StartsWith("41") || message.StartsWith("44")) break;
                    }
                }
            }
            catch (Exception) { }
            socket = null;
            if (stop.IsCancellationRequested) break;
            Status = "Terputus, menyambung lagi...";
            try { await Task.Delay(3000, stop.Token); }
            catch (Exception) { break; }
        }
    }
}

class MainForm : Form
{
    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    struct WaveFormat { public ushort Tag, Channels; public uint Rate, BytesPerSecond; public ushort Align, Bits, Extra; }
    [StructLayout(LayoutKind.Sequential)]
    struct WaveHeader { public IntPtr Data; public uint Length, Recorded; public IntPtr User; public uint Flags, Loops; public IntPtr Next, Reserved; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    struct WaveCaps { public ushort Mid, Pid; public uint Version; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Name; public uint Formats; public ushort Channels, Reserved; }

    [DllImport("winmm.dll")] static extern int waveInGetNumDevs();
    [DllImport("winmm.dll", CharSet = CharSet.Auto)] static extern int waveInGetDevCaps(IntPtr id, out WaveCaps caps, int size);
    [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr handle, int id, ref WaveFormat format, IntPtr window, IntPtr instance, int flags);
    [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr handle, IntPtr header, int size);
    [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr handle, IntPtr header, int size);
    [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr handle, IntPtr header, int size);
    [DllImport("winmm.dll")] static extern int waveInStart(IntPtr handle);
    [DllImport("winmm.dll")] static extern int waveInReset(IntPtr handle);
    [DllImport("winmm.dll")] static extern int waveInClose(IntPtr handle);

    const int BufferBytes = 1056; // ~33 ms pada 16 kHz mono 16-bit
    const int CallbackWindow = 0x10000;
    const int WaveData = 0x3C0;
    static readonly int HeaderSize = Marshal.SizeOf(typeof(WaveHeader));

    readonly string configPath;
    readonly Label connection = new Label(), state = new Label(), thresholdText = new Label(), holdText = new Label();
    readonly ComboBox devices = new ComboBox();
    readonly TrackBar threshold = new TrackBar(), hold = new TrackBar();
    readonly Panel meter = new Panel();
    readonly NotifyIcon tray = new NotifyIcon();
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    readonly short[] samples = new short[BufferBytes / 2];
    readonly IntPtr[] headers = new IntPtr[4];
    IntPtr mic;
    Link link;
    string code = "";
    int level, lastData, lastLoud;
    bool talking;

    public MainForm(string path)
    {
        configPath = path;
        Text = "PNGTuber Mic";
        ClientSize = new Size(340, 292);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        Font = new Font("Segoe UI", 9f);
        StartPosition = FormStartPosition.CenterScreen;

        Place(connection, 12, 10, 316, 20);
        var paste = new Button { Text = "Tempel kode" };
        paste.Click += (s, e) => PasteCode();
        Place(paste, 12, 34, 110, 28);

        devices.DropDownStyle = ComboBoxStyle.DropDownList;
        Place(devices, 12, 72, 316, 24);
        Place(meter, 12, 104, 316, 18);
        meter.BackColor = Color.Gainsboro;
        meter.Paint += PaintMeter;
        Place(state, 12, 126, 316, 20);

        Place(thresholdText, 12, 152, 316, 18);
        Slider(threshold, 170, 1, 99, 35);
        Place(holdText, 12, 218, 316, 18);
        Slider(hold, 236, 0, 1500, 200);

        devices.Items.Add("Mic bawaan Windows");
        for (int i = 0; i < waveInGetNumDevs(); i++)
        {
            WaveCaps caps;
            devices.Items.Add(waveInGetDevCaps((IntPtr)i, out caps, Marshal.SizeOf(typeof(WaveCaps))) == 0 ? caps.Name : "Mikrofon " + (i + 1));
        }
        devices.SelectedIndex = 0;
        LoadConfig();
        ShowValues();
        devices.SelectedIndexChanged += (s, e) => { StartMic(); SaveConfig(); };
        threshold.ValueChanged += (s, e) => { ShowValues(); SaveConfig(); meter.Invalidate(); };
        hold.ValueChanged += (s, e) => { ShowValues(); SaveConfig(); };

        tray.Icon = SystemIcons.Application;
        tray.Text = "PNGTuber Mic";
        tray.DoubleClick += (s, e) => Restore();
        tray.ContextMenu = new ContextMenu(new[] {
            new MenuItem("Buka", (s, e) => Restore()),
            new MenuItem("Keluar", (s, e) => Close())
        });
        Resize += (s, e) => { if (WindowState == FormWindowState.Minimized) { Hide(); tray.Visible = true; } };

        timer.Interval = 1000;
        timer.Tick += (s, e) =>
        {
            connection.Text = link == null ? "Belum ada kode. Salin dari halaman PNGTuber Manager." : link.Status;
            // Mic dicabut atau belum siap: coba buka lagi
            if (Environment.TickCount - lastData > 3000) StartMic();
        };
    }

    void Place(Control control, int x, int y, int width, int height)
    {
        control.SetBounds(x, y, width, height);
        Controls.Add(control);
    }

    void Slider(TrackBar bar, int y, int min, int max, int value)
    {
        bar.Minimum = min;
        bar.Maximum = max;
        bar.Value = value;
        bar.TickStyle = TickStyle.None;
        bar.AutoSize = false;
        Place(bar, 6, y, 328, 32);
    }

    void ShowValues()
    {
        thresholdText.Text = "Sensitivitas: bicara kalau melewati " + threshold.Value;
        holdText.Text = "Tahan mulut terbuka " + hold.Value + " ms";
    }

    void Restore()
    {
        Show();
        WindowState = FormWindowState.Normal;
        tray.Visible = false;
        Activate();
    }

    void PaintMeter(object sender, PaintEventArgs e)
    {
        e.Graphics.FillRectangle(talking ? Brushes.MediumSeaGreen : Brushes.SlateGray, 0, 0, meter.Width * level / 100, meter.Height);
        e.Graphics.FillRectangle(Brushes.DarkOrange, meter.Width * threshold.Value / 100, 0, 2, meter.Height);
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        Connect();
        StartMic();
        timer.Start();
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        timer.Stop();
        StopMic();
        if (link != null) link.Close();
        tray.Dispose();
        base.OnFormClosed(e);
    }

    static Match ParseCode(string text)
    {
        return Regex.Match((text ?? "").Trim(), @"^(https?://[^|\s]+)\|(mic_[a-f0-9]{32})$");
    }

    void PasteCode()
    {
        var text = Clipboard.ContainsText() ? Clipboard.GetText() : "";
        if (!ParseCode(text).Success)
        {
            MessageBox.Show(this, "Clipboard tidak berisi kode mini app. Buka PNGTuber Manager, klik \"Salin kode mini app\", lalu coba lagi.", Text);
            return;
        }
        code = text.Trim();
        SaveConfig();
        Connect();
    }

    void Connect()
    {
        var match = ParseCode(code);
        if (link != null) link.Close();
        link = null;
        if (match.Success)
        {
            try { link = new Link(match.Groups[1].Value, match.Groups[2].Value); }
            catch (UriFormatException) { }
        }
        if (link != null) link.Talk(talking);
        connection.Text = link == null ? "Belum ada kode. Salin dari halaman PNGTuber Manager." : link.Status;
    }

    void LoadConfig()
    {
        if (!File.Exists(configPath)) return;
        foreach (var line in File.ReadAllLines(configPath))
        {
            var at = line.IndexOf('=');
            if (at < 0) continue;
            var name = line.Substring(0, at);
            var value = line.Substring(at + 1);
            int number;
            var isNumber = int.TryParse(value, out number);
            if (name == "code") code = value;
            else if (name == "device" && devices.Items.Contains(value)) devices.SelectedItem = value;
            else if (name == "threshold" && isNumber) threshold.Value = Math.Max(1, Math.Min(99, number));
            else if (name == "hold" && isNumber) hold.Value = Math.Max(0, Math.Min(1500, number));
        }
    }

    void SaveConfig()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(configPath));
            File.WriteAllLines(configPath, new[] { "code=" + code, "device=" + devices.SelectedItem, "threshold=" + threshold.Value, "hold=" + hold.Value });
        }
        catch (IOException) { }
    }

    void StartMic()
    {
        StopMic();
        lastData = Environment.TickCount;
        var format = new WaveFormat { Tag = 1, Channels = 1, Rate = 16000, BytesPerSecond = 32000, Align = 2, Bits = 16 };
        // Indeks 0 = -1 (mikrofon bawaan Windows)
        if (waveInOpen(out mic, devices.SelectedIndex - 1, ref format, Handle, IntPtr.Zero, CallbackWindow) != 0)
        {
            mic = IntPtr.Zero;
            state.Text = "Mic tidak bisa dibuka";
            return;
        }
        for (int i = 0; i < headers.Length; i++)
        {
            var header = new WaveHeader { Data = Marshal.AllocHGlobal(BufferBytes), Length = BufferBytes };
            headers[i] = Marshal.AllocHGlobal(HeaderSize);
            Marshal.StructureToPtr(header, headers[i], false);
            waveInPrepareHeader(mic, headers[i], HeaderSize);
            waveInAddBuffer(mic, headers[i], HeaderSize);
        }
        waveInStart(mic);
        state.Text = talking ? "Sedang bicara" : "Diam";
    }

    void StopMic()
    {
        if (mic == IntPtr.Zero) return;
        var handle = mic;
        mic = IntPtr.Zero; // buffer yang dikembalikan waveInReset tidak diantrekan lagi
        waveInReset(handle);
        for (int i = 0; i < headers.Length; i++)
        {
            waveInUnprepareHeader(handle, headers[i], HeaderSize);
            Marshal.FreeHGlobal(Marshal.PtrToStructure<WaveHeader>(headers[i]).Data);
            Marshal.FreeHGlobal(headers[i]);
        }
        waveInClose(handle);
        level = 0;
        SetTalking(false);
    }

    void SetTalking(bool value)
    {
        if (talking == value) return;
        talking = value;
        state.Text = value ? "Sedang bicara" : "Diam";
        if (link != null) link.Talk(value);
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == WaveData && mic != IntPtr.Zero && message.WParam == mic) OnAudio(message.LParam);
        base.WndProc(ref message);
    }

    void OnAudio(IntPtr pointer)
    {
        if (Array.IndexOf(headers, pointer) < 0) return;
        var header = Marshal.PtrToStructure<WaveHeader>(pointer);
        int count = (int)header.Recorded / 2;
        if (count > 0)
        {
            Marshal.Copy(header.Data, samples, 0, count);
            double sum = 0;
            for (int i = 0; i < count; i++) sum += (double)samples[i] * samples[i];
            double rms = Math.Sqrt(sum / count) / 32768;
            // -60..0 dB menjadi skala 0..100, sama dengan halaman web
            level = (int)Math.Max(0, Math.Min(100, (20 * Math.Log10(rms + 1e-6) + 60) / 60 * 100));
            lastData = Environment.TickCount;
            bool loud = level >= threshold.Value;
            if (loud) lastLoud = lastData;
            SetTalking(loud || (talking && lastData - lastLoud < hold.Value));
            if (Visible) meter.Invalidate();
        }
        waveInAddBuffer(mic, pointer, HeaderSize);
    }
}

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        bool first;
        // Argumen pertama (opsional) = lokasi file pengaturan lain, dipakai saat uji coba
        var path = args.Length > 0 ? args[0]
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "PNGTuberMic", "config.txt");
        using (var single = new Mutex(true, args.Length > 0 ? "PNGTuberMicTest" : "PNGTuberMic", out first))
        {
            if (!first)
            {
                MessageBox.Show("PNGTuber Mic sudah berjalan. Cek ikon di dekat jam.", "PNGTuber Mic");
                return;
            }
            ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072; // TLS 1.2
            Application.EnableVisualStyles();
            Application.Run(new MainForm(path));
        }
    }
}
