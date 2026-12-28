// Setup and uninstaller of the Windows app. scripts/desktop-installer.mjs compiles it with the C#
// compiler that ships with Windows, so building needs nothing beyond Node. It installs for the
// current Windows account only, so it never asks for administrator rights.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Study Hub")]
[assembly: AssemblyProduct("Study Hub")]
[assembly: AssemblyVersion("__VERSION__")]
[assembly: AssemblyFileVersion("__VERSION__")]

static class Program
{
    const string Name = "Study Hub";
    const string Version = "__VERSION__";
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\StudyHub";
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "StudyHub");
    static readonly string MenuLink = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk");
    static readonly string DeskLink = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk");
    static bool quiet;

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        quiet = Has(args, "/S");
        try
        {
#if UNINSTALLER
            return Uninstall(args);
#else
            return Install();
#endif
        }
        catch (Exception e)
        {
            Say(e.Message, MessageBoxIcon.Error);
            return 1;
        }
    }

    static bool Has(string[] args, string flag)
    {
        foreach (string arg in args) if (string.Equals(arg, flag, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    static void Say(string text, MessageBoxIcon icon)
    {
        if (!quiet) MessageBox.Show(text, Name, MessageBoxButtons.OK, icon);
    }

    static bool Ask(string text)
    {
        return quiet || MessageBox.Show(text, Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) == DialogResult.OK;
    }

    static bool Running()
    {
        foreach (Process process in Process.GetProcessesByName("StudyHub"))
        {
            try
            {
                if (process.MainModule.FileName.StartsWith(Dir + "\\", StringComparison.OrdinalIgnoreCase)) return true;
            }
            catch { }
        }
        return false;
    }

    // Files of a running app can't be replaced or removed. The app hides in the tray when its
    // windows close, so say where to quit it.
    static bool WaitClosed()
    {
        while (Running())
        {
            if (quiet) return false;
            DialogResult answer = MessageBox.Show(
                "Study Hub đang chạy. Bấm chuột phải vào biểu tượng Study Hub ở khay hệ thống, chọn Thoát rồi bấm Retry.",
                Name, MessageBoxButtons.RetryCancel, MessageBoxIcon.Warning);
            if (answer != DialogResult.Retry) return false;
            Thread.Sleep(500);
        }
        return true;
    }

    static void Wipe(string path)
    {
        // Windows may hold a file for a moment after the app quits.
        for (int attempt = 0; Directory.Exists(path); attempt++)
        {
            try { Directory.Delete(path, true); }
            catch (Exception)
            {
                if (attempt >= 50) throw;
                Thread.Sleep(200);
            }
        }
    }

    static void Forget()
    {
        foreach (string link in new[] { MenuLink, DeskLink }) if (File.Exists(link)) File.Delete(link);
        Registry.CurrentUser.DeleteSubKeyTree(Key, false);
        // "Open at login" is written by the app itself, under a name Electron picks.
        foreach (string path in new[] { RunKey, @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" })
        {
            using (RegistryKey run = Registry.CurrentUser.OpenSubKey(path, true))
            {
                if (run == null) continue;
                foreach (string name in run.GetValueNames())
                {
                    string value = run.GetValue(name) as string;
                    if (value != null && value.IndexOf(Dir, StringComparison.OrdinalIgnoreCase) >= 0) run.DeleteValue(name, false);
                }
            }
        }
    }

#if UNINSTALLER
    static int Uninstall(string[] args)
    {
        string self = Application.ExecutablePath;
        if (!Has(args, "/run"))
        {
            if (!Ask("Gỡ Study Hub khỏi máy này?\n\nHồ sơ trong %APPDATA%\\study-hub-helper và các thư mục tài liệu của bạn vẫn được giữ.")) return 2;
            if (!WaitClosed()) return 3;
            // Windows can't delete a program while it runs, so a copy outside the folder does the work.
            if (self.StartsWith(Dir + "\\", StringComparison.OrdinalIgnoreCase))
            {
                string copy = Path.Combine(Path.GetTempPath(), "StudyHub-uninstall-" + Guid.NewGuid().ToString("N") + ".exe");
                File.Copy(self, copy);
                Process.Start(copy, "/run" + (quiet ? " /S" : ""));
                return 0;
            }
        }
        Forget();
        Wipe(Dir);
        Say("Đã gỡ Study Hub.", MessageBoxIcon.Information);
        if (Has(args, "/run"))
        {
            ProcessStartInfo cleanup = new ProcessStartInfo("cmd.exe", "/c ping -n 3 127.0.0.1 >nul & del /f /q \"" + self + "\"");
            cleanup.CreateNoWindow = true;
            cleanup.UseShellExecute = false;
            Process.Start(cleanup);
        }
        return 0;
    }
#else
    static int Install()
    {
        bool fresh;
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(Key)) fresh = key == null;
        if (!Ask((fresh ? "Cài" : "Cập nhật") + " Study Hub " + Version + " cho tài khoản Windows này?\n\nThư mục cài: " + Dir +
                 "\nHồ sơ và tài liệu cá nhân không bị thay đổi.")) return 2;
        if (!WaitClosed()) return 3;
        string next = Dir + ".new", old = Dir + ".old";
        Wipe(next);
        Wipe(old);
        Directory.CreateDirectory(Path.GetDirectoryName(Dir));
        Work("Đang chép Study Hub vào máy…", delegate(Action<int> report) { Extract(next, report); });
        if (Directory.Exists(Dir)) Directory.Move(Dir, old);
        try { Directory.Move(next, Dir); }
        catch
        {
            if (Directory.Exists(old) && !Directory.Exists(Dir)) Directory.Move(old, Dir);
            throw;
        }
        try { Wipe(old); } catch { }

        string exe = Path.Combine(Dir, "StudyHub.exe"), icon = Path.Combine(Dir, "StudyHub.ico");
        Directory.CreateDirectory(Path.GetDirectoryName(MenuLink));
        Shortcut(MenuLink, exe, icon);
        // A desktop shortcut the user deleted stays deleted on update.
        if (fresh || File.Exists(DeskLink)) Shortcut(DeskLink, exe, icon);
        Register(icon);
        if (!quiet)
        {
            ProcessStartInfo start = new ProcessStartInfo(exe);
            start.WorkingDirectory = Dir;
            start.UseShellExecute = false;
            // Set when setup is started from another Electron app. Electron would then run as Node.
            start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            Process.Start(start);
        }
        return 0;
    }

    static void Work(string title, Action<Action<int>> work)
    {
        if (quiet) { work(delegate(int _) { }); return; }
        Exception failed = null;
        Form form = new Form();
        form.Text = Name;
        form.ClientSize = new Size(420, 84);
        form.FormBorderStyle = FormBorderStyle.FixedDialog;
        form.ControlBox = false;
        form.StartPosition = FormStartPosition.CenterScreen;
        form.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Label label = new Label();
        label.Text = title;
        label.SetBounds(16, 16, 388, 20);
        ProgressBar bar = new ProgressBar();
        bar.SetBounds(16, 44, 388, 20);
        form.Controls.Add(label);
        form.Controls.Add(bar);
        form.Shown += delegate
        {
            Thread thread = new Thread(delegate()
            {
                try { work(delegate(int percent) { form.BeginInvoke((Action)delegate { bar.Value = percent; }); }); }
                catch (Exception e) { failed = e; }
                form.BeginInvoke((Action)form.Close);
            });
            thread.IsBackground = true;
            thread.Start();
        };
        Application.Run(form);
        if (failed != null) throw failed;
    }

    static void Extract(string into, Action<int> report)
    {
        string root = Path.GetFullPath(into) + "\\";
        using (Stream data = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
        using (ZipArchive zip = new ZipArchive(data, ZipArchiveMode.Read))
        {
            int done = 0, shown = -1, total = zip.Entries.Count;
            foreach (ZipArchiveEntry entry in zip.Entries)
            {
                string name = entry.FullName.Replace('\\', '/');
                while (name.StartsWith("./")) name = name.Substring(2);
                if (name.Length > 0 && !name.EndsWith("/"))
                {
                    string target = Path.GetFullPath(Path.Combine(root, name));
                    if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Gói cài có đường dẫn lạ: " + name);
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    using (Stream source = entry.Open())
                    using (FileStream file = File.Create(target)) source.CopyTo(file);
                }
                int percent = ++done * 100 / total;
                if (percent != shown) report(shown = percent);
            }
        }
    }

    static void Shortcut(string path, string target, string icon)
    {
        Type shell = Type.GetTypeFromProgID("WScript.Shell");
        object host = Activator.CreateInstance(shell);
        object link = shell.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, host, new object[] { path });
        Type type = link.GetType();
        type.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { target });
        type.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Dir });
        type.InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { icon + ",0" });
        type.InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Study Hub" });
        type.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
    }

    static void Register(string icon)
    {
        long size = 0;
        foreach (FileInfo file in new DirectoryInfo(Dir).GetFiles("*", SearchOption.AllDirectories)) size += file.Length;
        string uninstall = "\"" + Path.Combine(Dir, "Uninstall.exe") + "\"";
        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(Key))
        {
            key.SetValue("DisplayName", Name);
            key.SetValue("DisplayVersion", Version);
            key.SetValue("Publisher", Name);
            key.SetValue("DisplayIcon", icon);
            key.SetValue("InstallLocation", Dir);
            key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
            key.SetValue("UninstallString", uninstall);
            key.SetValue("QuietUninstallString", uninstall + " /S");
            key.SetValue("NoModify", 1, RegistryValueKind.DWord);
            key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            key.SetValue("EstimatedSize", (int)(size / 1024), RegistryValueKind.DWord);
        }
    }
#endif
}
