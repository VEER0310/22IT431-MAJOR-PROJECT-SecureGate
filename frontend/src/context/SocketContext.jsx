import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const { user } = useAuth();
    const socketRef = useRef(null);

    useEffect(() => {
        if (user) {
            const token = sessionStorage.getItem('accessToken');
            const newSocket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
                auth: { token },
                transports: ['websocket', 'polling']
            });
            newSocket.on('connect', () => setConnected(true));
            newSocket.on('disconnect', () => setConnected(false));
            socketRef.current = newSocket;
            setSocket(newSocket);
            return () => { newSocket.disconnect(); };
        } else {
            if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null; }
            setSocket(null);
            setConnected(false);
        }
    }, [user]);

    return (
        <SocketContext.Provider value={{ socket, connected }}>
            {children}
        </SocketContext.Provider>
    );
};
