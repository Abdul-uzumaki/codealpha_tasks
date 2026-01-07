/**
 * VideoGrid Component
 * 
 * Displays all video streams in a responsive grid:
 * - Local video (your camera)
 * - Remote videos (other participants)
 * - Screen share (if active)
 */

import React, { useEffect, useRef } from 'react';
import './VideoGrid.css';

function VideoGrid({
  localStream,
  remoteStreams,
  users,
  username,
  localVideoRef,
  screenStream
}) {
  /**
   * VideoTile Component
   * Renders a single video element with label
   */
  const VideoTile = ({ stream, label, isLocal, isMuted }) => {
    const videoRef = useRef(null);
    
    useEffect(() => {
      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
      }
    }, [stream]);
    
    // Check if video track is active
    const isVideoActive = stream?.getVideoTracks()[0]?.enabled;
    
    return (
      <div className="video-tile">
        <video
          ref={isLocal ? localVideoRef : videoRef}
          autoPlay
          playsInline
          muted={isMuted || isLocal}
          className={`video-element ${!isVideoActive ? 'video-off' : ''}`}
        />
        
        {/* Show placeholder if video is off */}
        {!isVideoActive && (
          <div className="video-placeholder">
            <div className="avatar">
              {label.charAt(0).toUpperCase()}
            </div>
          </div>
        )}
        
        <div className="video-label">
          {label} {isLocal && '(You)'}
        </div>
        
        {/* Muted indicator */}
        {!stream?.getAudioTracks()[0]?.enabled && (
          <div className="muted-indicator">🔇</div>
        )}
      </div>
    );
  };
  
  // Calculate grid layout based on number of videos
  const totalVideos = 1 + remoteStreams.size + (screenStream ? 1 : 0);
  const gridClass = `video-grid grid-${Math.min(totalVideos, 4)}`;
  
  return (
    <div className={gridClass}>
      {/* Screen share (prioritized if active) */}
      {screenStream && (
        <div className="screen-share-container">
          <VideoTile
            stream={screenStream}
            label="Screen Share"
            isLocal={true}
            isMuted={true}
          />
        </div>
      )}
      
      {/* Local video */}
      <VideoTile
        stream={localStream}
        label={username}
        isLocal={true}
        isMuted={true}
      />
      
      {/* Remote videos */}
      {users.map(user => {
        const stream = remoteStreams.get(user.socketId);
        return stream ? (
          <VideoTile
            key={user.socketId}
            stream={stream}
            label={user.username}
            isLocal={false}
            isMuted={false}
          />
        ) : null;
      })}
    </div>
  );
}

export default VideoGrid;