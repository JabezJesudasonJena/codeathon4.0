#!/bin/bash

# Educational Platform Edge Server - Status Script
# Display comprehensive status of all services

print_header() {
    echo -e "\033[1;34m$1\033[0m"
}

print_status() {
    echo -e "\033[0;34m[INFO]\033[0m $1"
}

print_success() {
    echo -e "\033[0;32m[✓]\033[0m $1"
}

print_warning() {
    echo -e "\033[1;33m[!]\033[0m $1"
}

print_error() {
    echo -e "\033[0;31m[✗]\033[0m $1"
}

check_service() {
    local service=$1
    local display_name=$2
    
    if command -v systemctl >/dev/null 2>&1; then
        if systemctl is-active --quiet "$service"; then
            print_success "$display_name: Running"
        else
            print_error "$display_name: Not running"
        fi
    else
        print_warning "$display_name: Cannot check (systemctl not available)"
    fi
}

check_port() {
    local port=$1
    local service=$2
    
    if netstat -tuln 2>/dev/null | grep -q ":$port "; then
        print_success "$service (port $port): Listening"
    else
        print_error "$service (port $port): Not listening"
    fi
}

check_connectivity() {
    local url=$1
    local service=$2
    
    if curl -s --max-time 5 "$url" >/dev/null 2>&1; then
        print_success "$service: Accessible"
    else
        print_error "$service: Not accessible"
    fi
}

# Header
echo "="*60
print_header "Educational Platform Edge Server Status"
echo "="*60
echo "Generated: $(date)"
echo ""

# System Information
print_header "System Information"
echo "Hostname: $(hostname)"
echo "Platform: $(uname -s) $(uname -r)"
echo "Architecture: $(uname -m)"
echo "Uptime: $(uptime -p 2>/dev/null || uptime)"
echo ""

# Service Status
print_header "Service Status"
check_service "eduplatform-edge" "Edge Server"
check_service "hostapd" "WiFi Hotspot"
check_service "dnsmasq" "DNS/DHCP"
check_service "nginx" "Web Server"
check_service "ssh" "SSH"
echo ""

# Port Status
print_header "Port Status"
check_port "3001" "Edge Server"
check_port "80" "HTTP"
check_port "443" "HTTPS"
check_port "53" "DNS"
check_port "22" "SSH"
echo ""

# Network Interfaces
print_header "Network Interfaces"
if command -v ip >/dev/null 2>&1; then
    ip -brief addr show | while read -r interface state addresses; do
        if [ "$state" = "UP" ]; then
            print_success "$interface: $addresses"
        else
            print_warning "$interface: $state"
        fi
    done
else
    ifconfig | grep -E "^[a-z0-9]+:" | while read -r line; do
        interface=$(echo $line | cut -d: -f1)
        echo "  $interface"
    done
fi
echo ""

# WiFi Hotspot Status
print_header "WiFi Hotspot Status"
if [ -f "/etc/hostapd/hostapd.conf" ]; then
    SSID=$(grep "^ssid=" /etc/hostapd/hostapd.conf 2>/dev/null | cut -d= -f2 || echo "Unknown")
    print_status "SSID: $SSID"
    
    # Check for connected clients
    if [ -f "/var/lib/dhcp/dhcpd.leases" ]; then
        CLIENTS=$(grep -c "lease " /var/lib/dhcp/dhcpd.leases 2>/dev/null || echo "0")
        print_status "Connected clients: $CLIENTS"
    fi
else
    print_warning "WiFi hotspot not configured"
fi
echo ""

# Connectivity Tests
print_header "Connectivity Tests"
check_connectivity "http://localhost:3001/health" "Edge Server Health"
check_connectivity "http://localhost:3001/api/health" "API Health"
if ping -c 1 8.8.8.8 >/dev/null 2>&1; then
    print_success "Internet connectivity: Available"
else
    print_warning "Internet connectivity: Not available"
fi
echo ""

# Resource Usage
print_header "Resource Usage"
if command -v free >/dev/null 2>&1; then
    MEMORY=$(free | grep Mem | awk '{printf "%.1f%%", ($3/$2)*100}')
    print_status "Memory usage: $MEMORY"
fi

if command -v df >/dev/null 2>&1; then
    DISK=$(df / | tail -1 | awk '{print $5}')
    print_status "Disk usage: $DISK"
fi

# Temperature (Raspberry Pi)
if [ -f "/sys/class/thermal/thermal_zone0/temp" ]; then
    TEMP=$(cat /sys/class/thermal/thermal_zone0/temp)
    TEMP_C=$((TEMP/1000))
    if [ $TEMP_C -gt 70 ]; then
        print_warning "Temperature: ${TEMP_C}°C (High)"
    else
        print_status "Temperature: ${TEMP_C}°C"
    fi
fi
echo ""

# Recent Logs
print_header "Recent Log Entries"
if [ -f "/var/log/eduplatform/edge.log" ]; then
    print_status "Last 3 edge server log entries:"
    tail -3 /var/log/eduplatform/edge.log 2>/dev/null || echo "  No logs available"
else
    print_status "Edge server logs not found"
fi
echo ""

# Quick Actions
print_header "Quick Actions"
echo "Start services:  ./scripts/start.sh"
echo "Stop services:   ./scripts/stop.sh"
echo "Backup data:     ./scripts/backup.sh"
echo "View logs:       journalctl -u eduplatform-edge -f"
echo "Web interface:   http://localhost:3001"
echo ""

print_status "Status check complete"