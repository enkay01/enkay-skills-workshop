using System;
using System.Diagnostics;
using System.IO;
using System.Text;

internal static class Program
{
    private const string PythonExe = @"__PYTHON_EXE__";

    private static string Expand(string arg)
    {
        if (arg == "~")
        {
            return Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        }
        if (arg.StartsWith("~/") || arg.StartsWith("~\\"))
        {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), arg.Substring(2));
        }
        return arg;
    }

    private static string Quote(string arg)
    {
        if (arg.Length > 0 && arg.IndexOfAny(new char[] { ' ', '\t', '\n', '\v', '"' }) < 0)
        {
            return arg;
        }

        StringBuilder builder = new StringBuilder();
        builder.Append('"');
        int backslashes = 0;
        foreach (char c in arg)
        {
            if (c == '\\')
            {
                backslashes++;
            }
            else if (c == '"')
            {
                builder.Append('\\', backslashes * 2 + 1);
                builder.Append('"');
                backslashes = 0;
            }
            else
            {
                if (backslashes > 0)
                {
                    builder.Append('\\', backslashes);
                    backslashes = 0;
                }
                builder.Append(c);
            }
        }
        if (backslashes > 0)
        {
            builder.Append('\\', backslashes * 2);
        }
        builder.Append('"');
        return builder.ToString();
    }

    public static int Main(string[] args)
    {
        StringBuilder commandLine = new StringBuilder();
        for (int i = 0; i < args.Length; i++)
        {
            if (i > 0)
            {
                commandLine.Append(' ');
            }
            commandLine.Append(Quote(Expand(args[i])));
        }

        ProcessStartInfo info = new ProcessStartInfo(PythonExe, commandLine.ToString());
        info.UseShellExecute = false;
        Process process = Process.Start(info);
        process.WaitForExit();
        return process.ExitCode;
    }
}
