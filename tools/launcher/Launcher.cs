// Peluncur 1-klik untuk website L'Incorruptible (mode admin, lokal).
// Dikompilasi menjadi L'Incorruptible.exe oleh tools/launcher/build.ps1 (pakai csc.exe bawaan .NET Framework).
//
// Alur:
//   1. Cari folder project (folder tempat .exe ini berada, atau folder bawaan di bawah).
//   2. Kalau dev server belum menyala di localhost:411 → jalankan `npm run dev` di jendela terminal yang
//      di-minimize (tutup jendela itu = server mati).
//   3. Tunggu sampai server menjawab (maks. 90 detik), lalu buka browser ke http://localhost:411.
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

static class Launcher
{
    const int Port = 411;
    const string Url = "http://localhost:411/";
    // Cadangan bila .exe dipindah ke tempat lain (mis. Desktop).
    const string DefaultProject = @"E:\My Project\Coding\Web\L'Incorruptible";

    [STAThread]
    static int Main()
    {
        string project = FindProject();
        if (project == null)
        {
            MessageBox.Show(
                "Folder project L'Incorruptible tidak ditemukan.\n\nLetakkan .exe ini di folder project (yang berisi package.json).",
                "L'Incorruptible", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }

        if (!IsListening())
        {
            try
            {
                var psi = new ProcessStartInfo("cmd.exe", "/k title L'Incorruptible - dev server (tutup jendela ini untuk mematikan) && npm run dev")
                {
                    WorkingDirectory = project,
                    UseShellExecute = true,
                    WindowStyle = ProcessWindowStyle.Minimized,
                };
                Process.Start(psi);
            }
            catch (Exception e)
            {
                MessageBox.Show("Gagal menjalankan npm run dev:\n" + e.Message, "L'Incorruptible",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }

            // tunggu server siap
            var deadline = DateTime.Now.AddSeconds(90);
            while (DateTime.Now < deadline && !IsReady()) Thread.Sleep(500);
            if (!IsReady())
            {
                MessageBox.Show(
                    "Server belum menjawab setelah 90 detik.\n\nCek jendela terminal \"L'Incorruptible - dev server\" di taskbar untuk melihat errornya.",
                    "L'Incorruptible", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return 1;
            }
        }

        Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true });
        return 0;
    }

    static string FindProject()
    {
        string here = AppDomain.CurrentDomain.BaseDirectory;
        foreach (var dir in new[] { here, Path.GetFullPath(Path.Combine(here, "..")), Path.GetFullPath(Path.Combine(here, "..", "..")), DefaultProject })
        {
            if (File.Exists(Path.Combine(dir, "package.json")) && File.Exists(Path.Combine(dir, "vite.config.ts"))) return dir;
        }
        return null;
    }

    static bool IsListening()
    {
        try
        {
            using (var c = new TcpClient())
            {
                var r = c.BeginConnect("127.0.0.1", Port, null, null);
                return r.AsyncWaitHandle.WaitOne(300) && c.Connected;
            }
        }
        catch { return false; }
    }

    static bool IsReady()
    {
        try
        {
            var req = (HttpWebRequest)WebRequest.Create(Url);
            req.Method = "HEAD";
            req.Timeout = 1500;
            using (var res = (HttpWebResponse)req.GetResponse()) return (int)res.StatusCode < 500;
        }
        catch (WebException e)
        {
            // server menjawab walau dengan kode error → sudah siap
            return e.Response != null;
        }
        catch { return false; }
    }
}
