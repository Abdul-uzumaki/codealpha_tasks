/**
 * Whiteboard Component
 * 
 * Collaborative drawing canvas synchronized across all users:
 * - Draw with mouse/touch
 * - Color picker
 * - Brush size
 * - Clear canvas
 * - Real-time synchronization via Socket.IO
 */

import React, { useEffect, useRef, useState } from 'react';
import './Whiteboard.css';

function Whiteboard({ socket }) {
  const canvasRef = useRef(null);
  const contextRef = useRef(null);
  
  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(3);
  
  // Available colors
  const colors = [
    '#000000', // Black
    '#FF0000', // Red
    '#00FF00', // Green
    '#0000FF', // Blue
    '#FFFF00', // Yellow
    '#FF00FF', // Magenta
    '#00FFFF', // Cyan
    '#FFFFFF'  // White
  ];
  
  /**
   * Initialize canvas
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    
    // Get context and configure
    const context = canvas.getContext('2d');
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = color;
    context.lineWidth = brushSize;
    
    contextRef.current = context;
    
    // Handle window resize
    const handleResize = () => {
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      context.putImageData(imageData, 0, 0);
      context.lineCap = 'round';
      context.lineJoin = 'round';
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  /**
   * Update brush settings
   */
  useEffect(() => {
    if (contextRef.current) {
      contextRef.current.strokeStyle = color;
      contextRef.current.lineWidth = brushSize;
    }
  }, [color, brushSize]);
  
  /**
   * Socket event listeners
   */
  useEffect(() => {
    if (!socket) return;
    
    // Receive whiteboard state when joining
    socket.on('whiteboard-state', (state) => {
      console.log('Received whiteboard state:', state.length, 'commands');
      state.forEach(drawData => {
        drawOnCanvas(drawData);
      });
    });
    
    // Receive drawing from other users
    socket.on('whiteboard-draw', (drawData) => {
      drawOnCanvas(drawData);
    });
    
    // Receive clear command
    socket.on('whiteboard-clear', () => {
      clearCanvas(false);
    });
    
    return () => {
      socket.off('whiteboard-state');
      socket.off('whiteboard-draw');
      socket.off('whiteboard-clear');
    };
  }, [socket]);
  
  /**
   * Draw on canvas (from local or remote)
   */
  const drawOnCanvas = (drawData) => {
    const context = contextRef.current;
    if (!context) return;
    
    const { type, x, y, prevX, prevY, color, size } = drawData;
    
    if (type === 'start') {
      context.beginPath();
      context.moveTo(x, y);
    } else if (type === 'draw') {
      context.strokeStyle = color;
      context.lineWidth = size;
      context.beginPath();
      context.moveTo(prevX, prevY);
      context.lineTo(x, y);
      context.stroke();
    }
  };
  
  /**
   * Start drawing
   */
  const startDrawing = (e) => {
    const { offsetX, offsetY } = getCoordinates(e);
    
    setIsDrawing(true);
    
    const drawData = {
      type: 'start',
      x: offsetX,
      y: offsetY,
      color,
      size: brushSize
    };
    
    drawOnCanvas(drawData);
    
    // Broadcast to other users
    socket.emit('whiteboard-draw', drawData);
  };
  
  /**
   * Draw
   */
  const draw = (e) => {
    if (!isDrawing) return;
    
    const { offsetX, offsetY } = getCoordinates(e);
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    // Get previous position
    const prevX = e.clientX - rect.left - e.movementX;
    const prevY = e.clientY - rect.top - e.movementY;
    
    const drawData = {
      type: 'draw',
      x: offsetX,
      y: offsetY,
      prevX,
      prevY,
      color,
      size: brushSize
    };
    
    drawOnCanvas(drawData);
    
    // Broadcast to other users
    socket.emit('whiteboard-draw', drawData);
  };
  
  /**
   * Stop drawing
   */
  const stopDrawing = () => {
    setIsDrawing(false);
  };
  
  /**
   * Get coordinates (works for mouse and touch)
   */
  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    if (e.touches) {
      // Touch event
      return {
        offsetX: e.touches[0].clientX - rect.left,
        offsetY: e.touches[0].clientY - rect.top
      };
    } else {
      // Mouse event
      return {
        offsetX: e.nativeEvent.offsetX,
        offsetY: e.nativeEvent.offsetY
      };
    }
  };
  
  /**
   * Clear canvas
   */
  const clearCanvas = (broadcast = true) => {
    const canvas = canvasRef.current;
    const context = contextRef.current;
    
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      // Fill with white background
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);
      
      if (broadcast) {
        socket.emit('whiteboard-clear');
      }
    }
  };
  
  return (
    <div className="whiteboard-container">
      <div className="whiteboard-header">
        <h3>Collaborative Whiteboard</h3>
        
        <div className="whiteboard-controls">
          {/* Color picker */}
          <div className="color-picker">
            {colors.map(c => (
              <button
                key={c}
                className={`color-btn ${color === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
                title={c}
              />
            ))}
          </div>
          
          {/* Brush size */}
          <div className="brush-size">
            <label>Size:</label>
            <input
              type="range"
              min="1"
              max="20"
              value={brushSize}
              onChange={(e) => setBrushSize(parseInt(e.target.value))}
            />
            <span>{brushSize}px</span>
          </div>
          
          {/* Clear button */}
          <button className="clear-btn" onClick={() => clearCanvas(true)}>
            🗑️ Clear
          </button>
        </div>
      </div>
      
      <canvas
        ref={canvasRef}
        className="whiteboard-canvas"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
      />
    </div>
  );
}

export default Whiteboard;