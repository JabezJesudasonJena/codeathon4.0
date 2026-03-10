#!/bin/bash

# Educational Platform Edge Server - Start Script
# Start all required services for the edge server

set -e

print_status() {
    echo -e "\033[0;34m[INFO]\033[0m $1"
}

print_success() {
    echo -e "\033[0;32m[SUCCESS]\033[0m $1"
}

print_error() {
    echo -e "\033[0;31m[ERROR]\033[0m $1"
}

print_status "Starting Educational Platform Edge Server..."

# Check if running as root for system services
if [ "$EUID" -eq 0 ]; then
    # Start system services
    print_status "Starting system services..."
    
    # Start WiFi hotspot
    systemctl start hostapd
    systemctl start dnsmasq
    
    # Start web server
    systemctl start nginx
    
    # Start edge server
    systemctl start eduplatform-edge
    
    print_success "System services started"
    
    # Show status
    echo ""
    echo "Service Status:"
    systemctl --no-pager status eduplatform-edge hostapd dnsmasq nginx | grep -E "(Active|Main PID)"
    
else
    # Start as user (development mode)
    print_status "Starting in development mode..."
    
    # Check if Node.js is available
    if ! command -v node &> /dev/null; then
        print_error "Node.js not found. Please install Node.js first."
        exit 1
    fi
    
    # Start the edge server
    cd "$(dirname "$0")/.."
    
    # Create necessary directories
    mkdir -p data logs public/{materials,uploads,static}
    
    # Start server in background
    NODE_ENV=development npm start &
    SERVER_PID=$!
    
    # Wait a moment for server to start
    sleep 3
    
    # Check if server is running
    if curl -s http://localhost:3001/health > /dev/null 2>&1; then
        print_success "Edge server started successfully"
        echo "Server PID: $SERVER_PID"
        echo "Access: http://localhost:3001"
        echo "Health: http://localhost:3001/health"
        
        # Save PID for stop script
        echo $SERVER_PID > .server.pid
    else
        print_error "Failed to start edge server"
        kill $SERVER_PID 2>/dev/null || true
        exit 1
    fi
fi

echo ""
print_success "Educational Platform Edge Server is running!"
echo ""
echo "Access points:"
echo "  - Local: http://localhost:3001"
echo "  - Hotspot: http://192.168.4.1 (when WiFi hotspot active)"
echo "  - Health: http://localhost:3001/health"
echo "  - Admin: http://localhost:3001/admin"
echo ""
echo "To stop: ./scripts/stop.sh"
echo "To check status: ./scripts/status.sh"