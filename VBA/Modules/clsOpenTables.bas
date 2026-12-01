'======================================================
' Declare Tables Object
'------------------------------------------------------
Option Compare Database
Option Explicit
'======================================================
' Declare Private Member Fields
'------------------------------------------------------
Private m_index As Integer
Private m_count As Integer
Private m_table As String
Private m_openTables As Collection
'======================================================
' Declare Public Functions
'======================================================
' Public Constructor Function
'------------------------------------------------------
Public Sub Init(table As String, index As Integer, add As Boolean)
    m_table = table
    m_count = 0
    m_index = index
    Set m_openTables = New Collection
    If add = True Then
    m_openTables.add (table)
    End If
End Sub
'======================================================
' Declare Getter Functions
'======================================================
'' Getter Get OpenTables Item and Count
'------------------------------------------------------
Public Property Get GetOpenTablesItem(index As Integer) As String
    GetOpenTablesItem = m_openTables.item(index)
End Property
Public Property Get GetOpenTablesCount() As Integer
    GetOpenTablesCount = m_openTables.Count
End Property
'======================================================
' Declare Setter Functions
'======================================================
' Public Setter Example
'------------------------------------------------------
Public Property Let SetTable(value As String)
    value = RemoveSymbols(value)
    m_table = Trim(value)
End Property
'======================================================
' Public Add to Open Tables Setter
'------------------------------------------------------
Public Sub AddTable(value As String)
    m_openTables.add (value)
End Sub
'======================================================
' Public Remove Table from Open Tables Setter
'------------------------------------------------------
Public Sub RemoveTable(value As Integer)
    m_openTables.Remove (value)
End Sub
'======================================================
' Declare Public Utility Functions
'======================================================
' Find Table from OpenTables
'------------------------------------------------------
Public Function FindTable(value As String)
    Dim i As Integer
    i = 1
    FindTable = RemoveSymbols(value)
    If m_openTables.Count = 0 Then Exit Function
    For i = 1 To m_openTables.Count
        If m_openTables.item(i) = value Then
            FindTable = m_openTables.item(i)
            Exit Function
        End If
    Next i
End Function
'======================================================
' Clear Tables from OpenTables
'------------------------------------------------------
Public Function ClearValues()
    Dim i As Integer
    i = 1
    If m_openTables.Count = 0 Then Exit Function
    For i = 1 To m_openTables.Count
    m_openTables.Remove (i)
    Next i
End Function
'======================================================
' Declare Private Functions
'======================================================
' Declare Private Constructor Function
'------------------------------------------------------
Private Sub Class_Initialize()
    m_index = 0
    m_count = 0
    m_table = ""
End Sub
