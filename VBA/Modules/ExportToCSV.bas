'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 01/02/2026
' Date Updated: 01/02/2026
'======================================================
' Assign option compare for Module => modExportToCSV
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Declare Function Save Open Tables
'------------------------------------------------------
Public Function SaveOpenTables(ByVal OpenArray As Collection)

    Dim i As Integer
    For i = 1 To OpenArray.Count
        WriteStringToCSV OpenArray.item(i)
    Next i
'======================================================
' End of Function Save Open Tables
'------------------------------------------------------
End Function
'======================================================
' Declare Sub Write String to CSV
'------------------------------------------------------
Private Sub WriteStringToCSV(Data As String)
    DoCmd.OpenForm "SettingsForm", acNormal, , , , acHidden
    Dim filePath As String: filePath = Forms("SettingsForm").Input_FilePath
    Dim file As String: file = Forms("SettingsForm").Input_FileName
    DoCmd.Close acForm, "SettingsForm"
    Dim finalPath As String
    Dim fileNum As Integer
    Dim item As Variant
    finalPath = filePath & file
    fileNum = FreeFile
    Open finalPath For Output As #fileNum
        For Each item In OpenTables
            Print #fileNum, item
      Next item
    Close #fileNum
'======================================================
' End Sub Write String to CSV
'------------------------------------------------------
End Sub
'======================================================
