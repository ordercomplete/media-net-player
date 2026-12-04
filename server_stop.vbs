Set sh = CreateObject("WScript.Shell")
Set ex = sh.Exec("powershell -NoProfile -ExecutionPolicy Bypass -File ""D:\GEN\MediaNetPlayer\server_stop.ps1""")
Do While ex.Status = 0 : WScript.Sleep 200 : Loop
Dim out, tag, msg : out = Trim(ex.StdOut.ReadAll)
Dim p1 : p1 = InStr(out, "|")
If p1 > 0 Then tag = Left(out, p1 - 1) Else tag = out
msg = ""
Select Case tag
Case "ok"   : msg = "Сервер зупинено (ПІД " & Mid(out, Len(tag) + 2) & ")."
Case "none" : msg = "Сервер і так не запущений."
Case "skip" : msg = "На порті 8090 чужий процес (" & Mid(out, Len(tag) + 2) & ") — не чіпаємо."
Case Else   : msg = "Не вдалося зупинити сервер."
End Select
MsgBox msg, 64, "Мережевий плеєр — сервер"
