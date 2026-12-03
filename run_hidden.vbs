' Мережевий плеєр — прихований запуск сервера (для автозавантаження)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "D:\GEN\MediaNetPlayer"
sh.Run """D:\GEN\Tools\tools\python-3.14.9+20261021-win32-x64\python.exe"" server.py", 0, False
