'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 02/13/2026
' Date Updated: 12/01/2026
'======================================================
' Assign option compare for Form => Main Menu
Option Compare Database
Option Explicit On
'======================================================
' Function, Backup Database
'======================================================
Public Sub BackupDatabase()
    ' Get the current database file path and name
    Dim filePathSource As String : filePathSource = CurrentProject.Path & "\"
    Dim fileNameSource As String : fileNameSource = CurrentProject.Name
    Dim finalPathSource As String : finalPathSource = filePathSource & fileNameSource & ".accdb"
    ' Get the backup file path and name
    Dim filePathCopy As String : filePathCopy = CurrentProject.Path & "\Backup\"
    Dim fileNameCopy As String : fileNameCopy = "Backup_" & Format(Now(), "yyyy-mm-dd_hhnn") & ".accdb"
    Dim finalPathCopy As String : finalPathCopy = filePathCopy & fileNameCopy
    ' Misc Variables
    Dim fso As Object
    Dim backupFolder As String
    Dim f As Object
    Dim daysToKeep As Integer
    '======================================================
    Set fso = CreateObject("Scripting.FileSystemObject")
    daysToKeep = 30
    '======================================================
    ' Backup Database
    '------------------------------------------------------
    ' Backup the Database
    fso.CopyFile finalPathSource, finalPathCopy, True
    '======================================================
    ' Clean Up Backups
    '------------------------------------------------------
    ' Loop through files in the backup folder
    For Each f In fso.GetFolder(filePathCopy).Files
        'MsgBox "Checking File: " & f
        If DateDiff("d", f.DateLastModified, Now) > daysToKeep And
       fso.GetExtensionName(f.Name) = "accdb" Then
            f.delete True
    End If
    Next f
    '======================================================
End Sub
'======================================================
' End of Function Backup Database
'======================================================
