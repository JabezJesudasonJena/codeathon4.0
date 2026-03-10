#!/bin/bash

# Educational Platform Edge Server - Stop Script
# Stop all edge server services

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

print_status "Stopping Educational Platform Edge Server..."

if [ "$EUID" -eq 0 ]; then
    # Stop system services
    print_status "Stopping system services..."
    
    # Stop edge server
    systemctl stop eduplatform-edge || true
    
    # Stop WiFi hotspot
    systemctl stop hostapd || true
    systemctl stop dnsmasq || true
    
    # Stop web server (optional - might be used for other services)
    read -p "Stop nginx web server? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        systemctl stop nginx
        print_status "Nginx stopped"
    fi
    
    print_success "System services stopped"
    
else
    # Stop development mode
    print_status "Stopping development server..."
    
    cd "$(dirname "$0")/.."
    
    # Stop server using PID file
    if [ -f ".server.pid" ]; then
        SERVER_PID=$(cat .server.pid)
        if kill -0 $SERVER_PID 2>/dev/null; then
            print_status "Stopping server (PID: $SERVER_PID)..."
            kill $SERVER_PID
            sleep 2
            
            # Force kill if still running
            if kill -0 $SERVER_PID 2>/dev/null; then
                print_status "Force stopping server..."
                kill -9 $SERVER_PID
            fi
            
            print_success "Server stopped"
        else
            print_status "Server was not running"
        fi
        
        rm -f .server.pid
    else
        # Try to find and stop node processes
        PIDS=$(pgrep -f "node.*server.js" || true)
        if [ -n "$PIDS" ]; then
            print_status "Found running servers, stopping..."
            echo $PIDS | xargs kill
            sleep 2
            
            # Force kill any remaining
            PIDS=$(pgrep -f "node.*server.js" || true)
            if [ -n "$PIDS" ]; then
                echo $PIDS | xargs kill -9
            fi
            
            print_success "Servers stopped"
        else
            print_status "No running servers found"
        fi
    fi
fi

# Clean up temporary files
print_status "Cleaning up temporary files..."
cd "$(dirname "$0")/.."
rm -f .server.pid
rm -f logs/*.tmp

print_success "Educational Platform Edge Server stopped"
echo ""
echo "To start again: ./scripts/start.sh"