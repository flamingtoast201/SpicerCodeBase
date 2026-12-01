'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 01/02/2026
' Date Updated: 01/02/2026
'======================================================
' Assign option compare for Module => Import From CSV
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Declare Sub Import From CSV
'------------------------------------------------------
Function ImportFromCSV() As Collection
    Dim OpenTables As New Collection: Set OpenTables = Nothing
    On Error GoTo ErrorHandler
    DoCmd.OpenForm "SettingsForm", acNormal, , , , acHidden
    Dim filePath As String: filePath = Forms("SettingsForm").Input_FilePath
    Dim fileName As String: fileName = Forms("SettingsForm").Input_FileName
    DoCmd.Close acForm, "SettingsForm"
    Dim finalPath As String: finalPath = filePath & fileName
    Dim fileNum As Integer: fileNum = FreeFile()
    Dim lineData As String
    Dim i As Integer: i = 0
    If Dir(finalPath) = "" Then
    'MsgBox "Exiting Import to CSV"
        Exit Function
    End If
    If OpenTables Is Nothing Then Set OpenTables = New Collection
    Open finalPath For Input As #fileNum
    Do While Not EOF(fileNum)
        Line Input #fileNum, lineData
        i = i + 1
        On Error Resume Next
        'MsgBox "Added the following to table: " & lineData
        OpenTables.add lineData
        On Error GoTo ErrorHandler
    Loop
    Set ImportFromCSV = OpenTables
    Close #fileNum
    Exit Function
ErrorHandler:
    If fileNum > 0 Then Close #fileNum
    MsgBox "Critical Error " & Err.Number & ": " & Err.Description, vbCritical
'======================================================
' End Sub mod Import From CSV
'------------------------------------------------------
End Function
'======================================================
