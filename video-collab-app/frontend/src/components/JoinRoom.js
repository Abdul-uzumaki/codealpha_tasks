/**
 * JoinRoom Component
 * 
 * Landing page where users enter:
 * - Username
 * - Room ID
 * 
 * No password required - simple room-based authentication
 */

import React, { useState } from 'react';
import './JoinRoom.css';

function JoinRoom({ onJoin }) {
  const [username, setUsername] = useState('');
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');
  
  /**
   * Handle form submission
   */
  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validation
    if (!username.trim()) {
      setError('Please enter a username');
      return;
    }
    
    if (!roomId.trim()) {
      setError('Please enter a room ID');
      return;
    }
    
    if (username.length < 2) {
      setError('Username must be at least 2 characters');
      return;
    }
    
    if (roomId.length < 3) {
      setError('Room ID must be at least 3 characters');
      return;
    }
    
    // Clear error and join
    setError('');
    onJoin(roomId.trim(), username.trim());
  };
  
  /**
   * Generate random room ID
   */
  const generateRoomId = () => {
    const randomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomId(randomId);
  };
  
  return (
    <div className="join-room">
      <div className="join-room-card">
        <div className="logo">
          <div className="logo-icon">📹</div>
          <h1>Video Collab</h1>
        </div>
        
        <p className="subtitle">
          Real-time video conferencing and collaboration
        </p>
        
        <form onSubmit={handleSubmit} className="join-form">
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              placeholder="Enter your name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={30}
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="roomId">Room ID</label>
            <div className="room-id-input">
              <input
                id="roomId"
                type="text"
                placeholder="Enter room ID"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                maxLength={20}
              />
              <button
                type="button"
                className="generate-btn"
                onClick={generateRoomId}
                title="Generate random room ID"
              >
                🎲
              </button>
            </div>
          </div>
          
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}
          
          <button type="submit" className="join-btn">
            Join Room
          </button>
        </form>
        
        <div className="info-section">
          <h3>Features:</h3>
          <ul>
            <li>✓ Multi-user video calling</li>
            <li>✓ Screen sharing</li>
            <li>✓ Collaborative whiteboard</li>
            <li>✓ File sharing</li>
            <li>✓ Real-time chat</li>
          </ul>
        </div>
        
        <div className="privacy-note">
          🔒 All communication is peer-to-peer encrypted via WebRTC
        </div>
      </div>
    </div>
  );
}

export default JoinRoom;