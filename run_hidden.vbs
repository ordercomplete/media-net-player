' MediaNetPlayer - hidden server start (autostart / desktop shortcut)
' interpreter found generically: Windows 'py' launcher (any Python 3.9+); server is stdlib-only
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "D:\GEN\MediaNetPlayer"
sh.Run "py -3 server.py", 0, False
