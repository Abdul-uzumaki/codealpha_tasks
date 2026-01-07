/**
 * Main Application Component
 * 
 * This is the root component that manages:
 * - Room joining/leaving
 * - Socket.IO connection
 * - WebRTC peer connections
 * - Application state
 */

import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import JoinRoom from './components/JoinRoom';
import VideoGrid from './components/VideoGrid';
import Whiteboard from './components/Whiteboard';
import FileShare from './components/FileShare';
import Controls from './components/Controls';
import './App.css';

// Server URL - change this if deploying
const SERVER_URL = 'http://localhost:5000';

// ICE servers for WebRTC (using free STUN servers)
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

function App() {
  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  // Room and user state
  const [inRoom, setInRoom] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [username, setUsername] = useState('');
  const [users, setUsers] = useState([]);
  
  // Media state
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const [screenStream, setScreenStream] = useState(null);
  
  // UI state
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isAudioOn, setIsAudioOn] = useState(true);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [showFileShare, setShowFileShare] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  
  // ============================================
  // REFS (Persistent across re-renders)
  // ============================================
  
  const socketRef = useRef(null);
  const peersRef = useRef(new Map()); // Map of socketId -> RTCPeerConnection
  const localVideoRef = useRef(null);
  
  // ============================================
  // SOCKET.IO CONNECTION
  // ============================================
  
  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io(SERVER_URL, {
      transports: ['websocket', 'polling']
    });
    
    const socket = socketRef.current;
    
    // Connection established
    socket.on('connect', () => {
      console.log('Connected to server:', socket.id);
    });
    
    // Handle connection errors
    socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      alert('Failed to connect to server. Please check if the server is running.');
    });
    
    // Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, []);
  
  // ============================================
  // SOCKET EVENT HANDLERS
  // ============================================
  
  useEffect(() => {
    if (!socketRef.current || !inRoom) return;
    
    const socket = socketRef.current;
    
    // Existing users in room
    socket.on('room-users', (roomUsers) => {
      console.log('Existing users:', roomUsers);
      setUsers(roomUsers);
      
      // Create peer connections with existing users
      roomUsers.forEach(user => {
        createPeerConnection(user.socketId, true);
      });
    });
    
    // New user joined
    socket.on('user-joined', (userData) => {
      console.log('User joined:', userData);
      setUsers(prev => [...prev, userData]);
    });
    
    // User left
    socket.on('user-left', ({ socketId }) => {
      console.log('User left:', socketId);
      
      // Remove user from list
      setUsers(prev => prev.filter(u => u.socketId !== socketId));
      
      // Close peer connection
      closePeerConnection(socketId);
      
      // Remove remote stream
      setRemoteStreams(prev => {
        const newStreams = new Map(prev);
        newStreams.delete(socketId);
        return newStreams;
      });
    });
    
    // WebRTC signaling events
    socket.on('offer', handleReceiveOffer);
    socket.on('answer', handleReceiveAnswer);
    socket.on('ice-candidate', handleReceiveIceCandidate);
    
    // Chat messages
    socket.on('chat-message', (data) => {
      setChatMessages(prev => [...prev, data]);
    });
    
    // Cleanup
    return () => {
      socket.off('room-users');
      socket.off('user-joined');
      socket.off('user-left');
      socket.off('offer');
      socket.off('answer');
      socket.off('ice-candidate');
      socket.off('chat-message');
    };
  }, [inRoom]);
  
  // ============================================
  // WEBRTC PEER CONNECTION MANAGEMENT
  // ============================================
  
  /**
   * Create a new peer connection
   * @param {string} socketId - Remote peer's socket ID
   * @param {boolean} initiator - True if we should send offer
   */
  const createPeerConnection = (socketId, initiator) => {
    try {
      console.log(`Creating peer connection with ${socketId}`);
      
      // Create new RTCPeerConnection
      const peerConnection = new RTCPeerConnection(ICE_SERVERS);
      
      // Add local stream tracks to connection
      if (localStream) {
        localStream.getTracks().forEach(track => {
          peerConnection.addTrack(track, localStream);
        });
      }
      
      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          socketRef.current.emit('ice-candidate', {
            candidate: event.candidate,
            to: socketId
          });
        }
      };
      
      // Handle incoming tracks (remote stream)
      peerConnection.ontrack = (event) => {
        console.log('Received remote track from', socketId);
        setRemoteStreams(prev => {
          const newStreams = new Map(prev);
          newStreams.set(socketId, event.streams[0]);
          return newStreams;
        });
      };
      
      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log(`Connection state with ${socketId}:`, peerConnection.connectionState);
        
        if (peerConnection.connectionState === 'failed') {
          console.error('Connection failed, attempting restart...');
          peerConnection.restartIce();
        }
      };
      
      // Store peer connection
      peersRef.current.set(socketId, peerConnection);
      
      // If we're the initiator, create and send offer
      if (initiator) {
        createOffer(socketId, peerConnection);
      }
      
      return peerConnection;
      
    } catch (error) {
      console.error('Error creating peer connection:', error);
    }
  };
  
  /**
   * Create and send WebRTC offer
   */
  const createOffer = async (socketId, peerConnection) => {
    try {
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      
      socketRef.current.emit('offer', {
        offer,
        to: socketId
      });
      
      console.log('Offer sent to', socketId);
    } catch (error) {
      console.error('Error creating offer:', error);
    }
  };
  
  /**
   * Handle receiving WebRTC offer
   */
  const handleReceiveOffer = async ({ offer, from }) => {
    try {
      console.log('Received offer from', from);
      
      let peerConnection = peersRef.current.get(from);
      
      // Create peer connection if it doesn't exist
      if (!peerConnection) {
        peerConnection = createPeerConnection(from, false);
      }
      
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      
      // Create and send answer
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      
      socketRef.current.emit('answer', {
        answer,
        to: from
      });
      
      console.log('Answer sent to', from);
      
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  };
  
  /**
   * Handle receiving WebRTC answer
   */
  const handleReceiveAnswer = async ({ answer, from }) => {
    try {
      console.log('Received answer from', from);
      
      const peerConnection = peersRef.current.get(from);
      if (peerConnection) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
      }
      
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  };
  
  /**
   * Handle receiving ICE candidate
   */
  const handleReceiveIceCandidate = async ({ candidate, from }) => {
    try {
      const peerConnection = peersRef.current.get(from);
      if (peerConnection) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      }
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  };
  
  /**
   * Close peer connection
   */
  const closePeerConnection = (socketId) => {
    const peerConnection = peersRef.current.get(socketId);
    if (peerConnection) {
      peerConnection.close();
      peersRef.current.delete(socketId);
      console.log('Closed peer connection with', socketId);
    }
  };
  
  // ============================================
  // MEDIA STREAM MANAGEMENT
  // ============================================
  
  /**
   * Get user media (camera + microphone)
   */
  const getUserMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true
        }
      });
      
      setLocalStream(stream);
      
      // Display local video
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      
      return stream;
      
    } catch (error) {
      console.error('Error accessing media devices:', error);
      alert('Failed to access camera/microphone. Please check permissions.');
      throw error;
    }
  };
  
  /**
   * Join room
   */
  const handleJoinRoom = async (roomIdInput, usernameInput) => {
    try {
      // Get user media first
      await getUserMedia();
      
      // Join room via socket
      socketRef.current.emit('join-room', {
        roomId: roomIdInput,
        username: usernameInput
      });
      
      // Update state
      setRoomId(roomIdInput);
      setUsername(usernameInput);
      setInRoom(true);
      
      console.log(`Joined room: ${roomIdInput} as ${usernameInput}`);
      
    } catch (error) {
      console.error('Error joining room:', error);
    }
  };
  
  /**
   * Leave room
   */
  const handleLeaveRoom = () => {
    // Stop local stream
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
    
    // Stop screen share
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }
    
    // Close all peer connections
    peersRef.current.forEach((pc, socketId) => {
      pc.close();
    });
    peersRef.current.clear();
    
    // Clear remote streams
    setRemoteStreams(new Map());
    
    // Disconnect socket (will trigger server cleanup)
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = io(SERVER_URL);
    }
    
    // Reset state
    setInRoom(false);
    setUsers([]);
    setChatMessages([]);
    
    console.log('Left room');
  };
  
  // ============================================
  // MEDIA CONTROLS
  // ============================================
  
  /**
   * Toggle video
   */
  const toggleVideo = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOn(videoTrack.enabled);
      }
    }
  };
  
  /**
   * Toggle audio
   */
  const toggleAudio = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioOn(audioTrack.enabled);
      }
    }
  };
  
  /**
   * Start screen sharing
   */
  const startScreenShare = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });
      
      setScreenStream(stream);
      
      // Replace video track in all peer connections
      const videoTrack = stream.getVideoTracks()[0];
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      // Handle screen share stop
      videoTrack.onended = () => {
        stopScreenShare();
      };
      
      socketRef.current.emit('start-screen-share');
      
      console.log('Screen sharing started');
      
    } catch (error) {
      console.error('Error starting screen share:', error);
    }
  };
  
  /**
   * Stop screen sharing
   */
  const stopScreenShare = () => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
      
      // Restore camera video track
      if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        peersRef.current.forEach((pc) => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) {
            sender.replaceTrack(videoTrack);
          }
        });
      }
      
      socketRef.current.emit('stop-screen-share');
      
      console.log('Screen sharing stopped');
    }
  };
  
  /**
   * Send chat message
   */
  const sendChatMessage = (message) => {
    if (message.trim()) {
      socketRef.current.emit('chat-message', message);
    }
  };
  
  // ============================================
  // RENDER
  // ============================================
  
  return (
    <div className="app">
      {!inRoom ? (
        <JoinRoom onJoin={handleJoinRoom} />
      ) : (
        <div className="room-container">
          {/* Header */}
          <div className="room-header">
            <div className="room-info">
              <h2>Room: {roomId}</h2>
              <span className="username">Logged in as: {username}</span>
              <span className="user-count">{users.length + 1} participants</span>
            </div>
            <button className="leave-btn" onClick={handleLeaveRoom}>
              Leave Room
            </button>
          </div>
          
          {/* Main content area */}
          <div className="main-content">
            {/* Video grid */}
            {!showWhiteboard && !showFileShare && (
              <VideoGrid
                localStream={localStream}
                remoteStreams={remoteStreams}
                users={users}
                username={username}
                localVideoRef={localVideoRef}
                screenStream={screenStream}
              />
            )}
            
            {/* Whiteboard */}
            {showWhiteboard && (
              <Whiteboard socket={socketRef.current} />
            )}
            
            {/* File share */}
            {showFileShare && (
              <FileShare
                socket={socketRef.current}
                users={users}
                mySocketId={socketRef.current?.id}
              />
            )}
          </div>
          
          {/* Control panel */}
          <Controls
            isVideoOn={isVideoOn}
            isAudioOn={isAudioOn}
            isScreenSharing={!!screenStream}
            showWhiteboard={showWhiteboard}
            showFileShare={showFileShare}
            onToggleVideo={toggleVideo}
            onToggleAudio={toggleAudio}
            onToggleScreenShare={() => screenStream ? stopScreenShare() : startScreenShare()}
            onToggleWhiteboard={() => setShowWhiteboard(!showWhiteboard)}
            onToggleFileShare={() => setShowFileShare(!showFileShare)}
            chatMessages={chatMessages}
            onSendMessage={sendChatMessage}
          />
        </div>
      )}
    </div>
  );
}

export default App;