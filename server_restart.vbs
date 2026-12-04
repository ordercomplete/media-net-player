Set sh = CreateObject("WScript.Shell")
Set ex = sh.Exec("powershell -NoProfile -ExecutionPolicy Bypass -File ""D:\GEN\MediaNetPlayer\server_restart.ps1""")
Do While ex.Status = 0 : WScript.Sleep 200 : Loop
Dim out, tag, msg : out = Trim(ex.StdOut.ReadAll)
Dim p1 : p1 = InStr(out, "|")
If p1 > 0 Then tag = Left(out, p1 - 1) Else tag = out
msg = ""
If tag = "restart" Then
    Dim r : r = Mid(out, Len(tag) + 2)
    If Left(r, 4) = "none" Then
        msg = "Сервер не працював — запускаємо."
    ElseIf InStr(r, "ok|") > 0 And InStr(Mid(r, InStr(r, "|") + 1), "ok|") > 0 Then
        msg = "Сервер перезапущено."
    Else
        msg = "Результат: " & r
    End If
Else
    msg = "Не вдалося перезапустити сервер."
End If
MsgBox msg, 64, "Мережевий плеєр — сервер"
