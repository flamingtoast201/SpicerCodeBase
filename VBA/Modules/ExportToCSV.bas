'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 01/02/2026
' Date Updated: 12/01/2026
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
Private Sub WriteStringToCSV(saveFile As String, saveFileLocation As String)
    ' Get File Path
    Dim filePath As String : filePath = CurrentProject.Path & saveFileLocation
    ' Get File Name
    Dim file As String : file = saveFile
    ' Make Final Path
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
