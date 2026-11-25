// Peluncur 1-klik untuk aplikasi desktop L'Incorruptible (Electron, mode admin, lokal).
// Dikompilasi menjadi L'Incorruptible.exe oleh tools/launcher/build.ps1 (pakai csc.exe bawaan .NET Framework).
//
// Peluncur ini sengaja tipis: hanya mencari folder project lalu menjalankan Electron (node_modules\electron\dist\electron.exe
// electron\main.cjs). Splash, penyalaan dev server, jendela aplikasi, dan mematikan server saat keluar semuanya ditangani electron/main.cjs.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

static class Launcher
{
    const string Title = "L'Incorruptible";
    // Cadangan bila .exe dipindah ke tempat lain (mis. Desktop).
    const string DefaultProject = @"E:\My Project\Coding\Web\L'Incorruptible";

    [STAThread]
    static int Main()
    {
        string project = FindProject();
        if (project == null)
        {
            Error("Folder project L'Incorruptible tidak ditemukan.\n\nLetakkan .exe ini di folder project (yang berisi package.json).");
            return 1;
        }

        string electron = Path.Combine(project, @"node_modules\electron\dist\electron.exe");
        if (!File.Exists(electron))
        {
            Error("Electron belum terpasang.\n\nJalankan `npm install` di folder project, lalu buka lagi.");
            return 1;
        }

        try
        {
            Process.Start(new ProcessStartInfo(electron, "\"" + Path.Combine(project, @"electron\main.cjs") + "\"")
            {
                WorkingDirectory = project,
                UseShellExecute = false,
                CreateNoWindow = true,
            });
        }
        catch (Exception e)
        {
            Error("Gagal membuka aplikasi:\n" + e.Message);
            return 1;
        }
        return 0;
    }

    static void Error(string msg)
    {
        MessageBox.Show(msg, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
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
}
