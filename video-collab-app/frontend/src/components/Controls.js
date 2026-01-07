/**
 * Controls Component
 * 
 * Bottom control panel with:
 * - Video/Audio toggle
 * - Screen share toggle
 * - Whiteboard toggle
 * - File share toggle
 * - Chat panel
 */

import React, { useState, useRef, useEffect } from 'react';
import './Controls.css';

function Controls({
  isVideoOn,
  isAudioOn,
  isScreenSharing,
  showWhiteboard,
  showFileShare,
  onToggleVideo,
  onToggleAudio,
  onToggleScreenShare,
  onToggleWhiteboard,
  onToggleFileShare,
  chatMessages,
  onSendMessage
}) {
  const [showChat, setShowChat] = useState(false);
  const [message, setMessage] = useState('');
  
  const chatContainerRef = useRef(null);
  
  /**
   * Auto-scroll chat to bottom
   */
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);
  
  /**
   * Send message
   */
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (message.trim()) {
      onSendMessage(message);
      setMessage('');
    }
  };
  
  return (
    <div className="controls-container">
      {/* Main controls */}
      <div className="main-controls">
        {/* Video toggle */}
        <button
          className={`control-btn ${!isVideoOn ? 'off' : ''}`}
          onClick={onToggleVideo}
          title={isVideoOn ? 'Turn off camera' : 'Turn on camera'}
        >
          {isVideoOn ? '📹' : '📹❌'}
          <span>{isVideoOn ? 'Camera' : 'Camera Off'}</span>
        </button>
        
        {/* Audio toggle */}
        <button
          className={`control-btn ${!isAudioOn ? 'off' : ''}`}
          onClick={onToggleAudio}
          title={isAudioOn ? 'Mute' : 'Unmute'}
        >
          {isAudioOn ? '🎤' : '🔇'}
          <span>{isAudioOn ? 'Mic' : 'Muted'}</span>
        </button>
        
        {/* Screen share toggle */}
        <button
          className={`control-btn ${isScreenSharing ? 'active' : ''}`}
          onClick={onToggleScreenShare}
          title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
        >
          🖥️
          <span>{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
        </button>
        
        {/* Whiteboard toggle */}
        <button
          className={`control-btn ${showWhiteboard ? 'active' : ''}`}
          onClick={onToggleWhiteboard}
          title="Toggle whiteboard"
        >
          ✏️
          <span>Whiteboard</span>
        </button>
        
        {/* File share toggle */}
        <button
          className={`control-btn ${showFileShare ? 'active' : ''}`}
          onClick={onToggleFileShare}
          title="Toggle file sharing"
        >
          📁
          <span>Files</span>
        </button>
        
        {/* Chat toggle */}
        <button
          className={`control-btn ${showChat ? 'active' : ''}`}
          onClick={() => setShowChat(!showChat)}
          title="Toggle chat"
        >
          💬
          <span>Chat</span>
          {chatMessages.length > 0 && !showChat && (
            <span className="notification-badge">{chatMessages.length}</span>
          )}
        </button>
      </div>
      
      {/* Chat panel */}
      {showChat && (
        <div className="chat-panel">
          <div className="chat-header">
            <h4>Chat</h4>
            <button
              className="close-chat-btn"
              onClick={() => setShowChat(false)}
            >
              ✕
            </button>
          </div>
          
          <div className="chat-messages" ref={chatContainerRef}>
            {chatMessages.length === 0 ? (
              <div className="no-messages">No messages yet</div>
            ) : (
              chatMessages.map((msg, index) => (
                <div key={index} className="chat-message">
                  <div className="message-header">
                    <span className="message-username">{msg.username}</span>
                    <span className="message-time">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="message-text">{msg.message}</div>
                </div>
              ))
            )}
          </div>
          
          <form className="chat-input-form" onSubmit={handleSendMessage}>
            <input
              type="text"
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
            />
            <button type="submit" disabled={!message.trim()}>
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default Controls;