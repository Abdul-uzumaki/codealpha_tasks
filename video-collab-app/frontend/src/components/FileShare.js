/**
 * FileShare Component
 * 
 * Peer-to-peer file sharing:
 * - Select file to send
 * - Choose recipient
 * - Transfer via Socket.IO in chunks
 * - Download received files
 * 
 * Note: Files are NOT stored permanently - only in memory during transfer
 */

import React, { useState, useEffect, useRef } from 'react';
import './FileShare.css';

// Chunk size for file transfer (64KB)
const CHUNK_SIZE = 64 * 1024;

function FileShare({ socket, users, mySocketId }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [transfers, setTransfers] = useState([]);
  const [receivedFiles, setReceivedFiles] = useState([]);
  
  const fileInputRef = useRef(null);
  const transfersRef = useRef(new Map()); // Active transfers
  
  /**
   * Socket event listeners
   */
  useEffect(() => {
    if (!socket) return;
    
    // Receive file offer
    socket.on('file-offer', ({ fileName, fileSize, from, senderUsername }) => {
      const accept = window.confirm(
        `${senderUsername} wants to send you a file:\n\n` +
        `File: ${fileName}\n` +
        `Size: ${formatFileSize(fileSize)}\n\n` +
        `Accept?`
      );
      
      if (accept) {
        // Prepare to receive file
        transfersRef.current.set(from, {
          fileName,
          fileSize,
          chunks: [],
          receivedSize: 0
        });
        
        setTransfers(prev => [...prev, {
          id: from,
          fileName,
          fileSize,
          progress: 0,
          direction: 'receiving',
          from: senderUsername
        }]);
        
        socket.emit('file-accept', { to: from });
      }
    });
    
    // Sender receives acceptance
    socket.on('file-accept', ({ from }) => {
      const transfer = transfersRef.current.get(from);
      if (transfer && transfer.file) {
        sendFileInChunks(transfer.file, from);
      }
    });
    
    // Receive file chunk
    socket.on('file-chunk', ({ chunk, from, fileName }) => {
      const transfer = transfersRef.current.get(from);
      if (transfer) {
        transfer.chunks.push(chunk);
        transfer.receivedSize += chunk.length;
        
        const progress = (transfer.receivedSize / transfer.fileSize) * 100;
        
        setTransfers(prev =>
          prev.map(t =>
            t.id === from ? { ...t, progress } : t
          )
        );
      }
    });
    
    // File transfer complete
    socket.on('file-complete', ({ from, fileName }) => {
      const transfer = transfersRef.current.get(from);
      if (transfer) {
        // Reconstruct file from chunks
        const blob = new Blob(transfer.chunks);
        
        setReceivedFiles(prev => [...prev, {
          name: fileName,
          size: transfer.fileSize,
          blob,
          timestamp: Date.now()
        }]);
        
        // Remove from transfers
        setTransfers(prev => prev.filter(t => t.id !== from));
        transfersRef.current.delete(from);
        
        console.log('File received:', fileName);
      }
    });
    
    return () => {
      socket.off('file-offer');
      socket.off('file-accept');
      socket.off('file-chunk');
      socket.off('file-complete');
    };
  }, [socket]);
  
  /**
   * Handle file selection
   */
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Limit file size to 50MB
      if (file.size > 50 * 1024 * 1024) {
        alert('File size must be less than 50MB');
        return;
      }
      
      setSelectedFile(file);
    }
  };
  
  /**
   * Send file
   */
  const sendFile = async () => {
    if (!selectedFile || !selectedRecipient) {
      alert('Please select a file and recipient');
      return;
    }
    
    // Store transfer info
    transfersRef.current.set(selectedRecipient, {
      file: selectedFile,
      fileName: selectedFile.name,
      fileSize: selectedFile.size
    });
    
    // Add to UI
    setTransfers(prev => [...prev, {
      id: selectedRecipient,
      fileName: selectedFile.name,
      fileSize: selectedFile.size,
      progress: 0,
      direction: 'sending',
      to: users.find(u => u.socketId === selectedRecipient)?.username
    }]);
    
    // Send offer
    socket.emit('file-offer', {
      fileName: selectedFile.name,
      fileSize: selectedFile.size,
      to: selectedRecipient
    });
    
    console.log('File offer sent:', selectedFile.name);
  };
  
  /**
   * Send file in chunks
   */
  const sendFileInChunks = async (file, to) => {
    const reader = new FileReader();
    let offset = 0;
    
    const readNextChunk = () => {
      const slice = file.slice(offset, offset + CHUNK_SIZE);
      reader.readAsArrayBuffer(slice);
    };
    
    reader.onload = (e) => {
      const chunk = new Uint8Array(e.target.result);
      
      // Send chunk
      socket.emit('file-chunk', {
        chunk: Array.from(chunk),
        to,
        fileName: file.name
      });
      
      offset += chunk.length;
      
      // Update progress
      const progress = (offset / file.size) * 100;
      setTransfers(prev =>
        prev.map(t =>
          t.id === to ? { ...t, progress } : t
        )
      );
      
      // Continue or complete
      if (offset < file.size) {
        readNextChunk();
      } else {
        // Transfer complete
        socket.emit('file-complete', {
          to,
          fileName: file.name
        });
        
        setTimeout(() => {
          setTransfers(prev => prev.filter(t => t.id !== to));
          transfersRef.current.delete(to);
        }, 2000);
        
        console.log('File sent:', file.name);
      }
    };
    
    readNextChunk();
  };
  
  /**
   * Download received file
   */
  const downloadFile = (file) => {
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  
  /**
   * Format file size
   */
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };
  
  return (
    <div className="fileshare-container">
      <div className="fileshare-header">
        <h3>File Sharing</h3>
        <p className="subtitle">Share files directly with other participants</p>
      </div>
      
      <div className="fileshare-content">
        {/* Send file section */}
        <div className="send-file-section">
          <h4>Send File</h4>
          
          <div className="file-input-group">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <button
              className="select-file-btn"
              onClick={() => fileInputRef.current.click()}
            >
              📁 Select File
            </button>
            
            {selectedFile && (
              <div className="selected-file">
                <span className="file-name">{selectedFile.name}</span>
                <span className="file-size">({formatFileSize(selectedFile.size)})</span>
              </div>
            )}
          </div>
          
          <div className="recipient-group">
            <label>Send to:</label>
            <select
              value={selectedRecipient}
              onChange={(e) => setSelectedRecipient(e.target.value)}
              disabled={users.length === 0}
            >
              <option value="">Select recipient</option>
              {users.map(user => (
                <option key={user.socketId} value={user.socketId}>
                  {user.username}
                </option>
              ))}
            </select>
          </div>
          
          <button
            className="send-btn"
            onClick={sendFile}
            disabled={!selectedFile || !selectedRecipient}
          >
            📤 Send File
          </button>
        </div>
        
        {/* Active transfers */}
        {transfers.length > 0 && (
          <div className="transfers-section">
            <h4>Active Transfers</h4>
            {transfers.map(transfer => (
              <div key={transfer.id} className="transfer-item">
                <div className="transfer-info">
                  <span className="transfer-name">{transfer.fileName}</span>
                  <span className="transfer-direction">
                    {transfer.direction === 'sending' ? `→ ${transfer.to}` : `← ${transfer.from}`}
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${transfer.progress}%` }}
                  />
                </div>
                <span className="progress-text">{transfer.progress.toFixed(0)}%</span>
              </div>
            ))}
          </div>
        )}
        
        {/* Received files */}
        {receivedFiles.length > 0 && (
          <div className="received-files-section">
            <h4>Received Files</h4>
            {receivedFiles.map((file, index) => (
              <div key={index} className="received-file-item">
                <div className="file-info">
                  <span className="file-icon">📄</span>
                  <div>
                    <div className="file-name">{file.name}</div>
                    <div className="file-meta">
                      {formatFileSize(file.size)} • {new Date(file.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                <button
                  className="download-btn"
                  onClick={() => downloadFile(file)}
                >
                  ⬇️ Download
                </button>
              </div>
            ))}
          </div>
        )}
        
        {users.length === 0 && (
          <div className="no-users-message">
            No other participants to share files with
          </div>
        )}
      </div>
    </div>
  );
}

export default FileShare;