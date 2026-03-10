#!/bin/bash

# Educational Platform - Edge Server Setup Script for Raspberry Pi
# This script will install and configure the edge server for offline educational content delivery

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
EDGE_USER="eduplatform"
EDGE_HOME="/home/$EDGE_USER"
EDGE_DIR="$EDGE_HOME/edge-server"
SERVICE_NAME="eduplatform-edge"
WIFI_INTERFACE="wlan0"
HOTSPOT_SSID="EduPlatform-School"
HOTSPOT_PASSWORD="education2024"

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
check_root() {
    if [ "$EUID" -ne 0 ]; then
        print_error "Please run this script as root (use sudo)"
        exit 1
    fi
}

# Check if running on Raspberry Pi
check_raspberry_pi() {
    if ! grep -q "Raspberry Pi" /proc/device-tree/model 2>/dev/null; then
        print_warning "This script is optimized for Raspberry Pi. Continuing anyway..."
    else
        print_success "Raspberry Pi detected"
    fi
}

# Update system
update_system() {
    print_status "Updating system packages..."
    apt-get update -y
    apt-get upgrade -y
    print_success "System updated"
}

# Install required packages
install_packages() {
    print_status "Installing required packages..."
    
    # Node.js repository
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    
    # Install packages
    apt-get install -y \
        nodejs \
        npm \
        sqlite3 \
        hostapd \
        dnsmasq \
        iptables-persistent \
        nginx \
        git \
        curl \
        wget \
        unzip \
        ufw \
        fail2ban \
        logrotate \
        cron \
        systemd
    
    print_success "Packages installed"
}

# Create system user
create_user() {
    print_status "Creating system user: $EDGE_USER"
    
    if ! id "$EDGE_USER" &>/dev/null; then
        useradd -m -s /bin/bash "$EDGE_USER"
        usermod -aG sudo,netdev,gpio "$EDGE_USER"
        print_success "User $EDGE_USER created"
    else
        print_warning "User $EDGE_USER already exists"
    fi
}

# Setup directory structure
setup_directories() {
    print_status "Setting up directory structure..."
    
    # Create directories
    mkdir -p "$EDGE_DIR"/{data,logs,public,scripts,backups}
    mkdir -p "$EDGE_DIR/public"/{materials,uploads,static}
    mkdir -p "/var/log/eduplatform"
    
    # Set permissions
    chown -R "$EDGE_USER:$EDGE_USER" "$EDGE_HOME"
    chmod -R 750 "$EDGE_DIR"
    chmod -R 755 "$EDGE_DIR/public"
    
    print_success "Directories created"
}

# Install Node.js dependencies
install_node_dependencies() {
    print_status "Installing Node.js dependencies..."
    
    cd "$EDGE_DIR"
    
    # Copy package.json if it doesn't exist
    if [ ! -f "package.json" ]; then
        print_error "package.json not found. Please copy the edge server files first."
        exit 1
    fi
    
    # Install dependencies as edge user
    sudo -u "$EDGE_USER" npm install --production
    
    print_success "Node.js dependencies installed"
}

# Configure WiFi hotspot
configure_hotspot() {
    print_status "Configuring WiFi hotspot..."
    
    # Backup original configurations
    cp /etc/hostapd/hostapd.conf /etc/hostapd/hostapd.conf.backup 2>/dev/null || true
    cp /etc/dnsmasq.conf /etc/dnsmasq.conf.backup 2>/dev/null || true
    
    # Configure hostapd
    cat > /etc/hostapd/hostapd.conf << EOF
interface=$WIFI_INTERFACE
driver=nl80211
ssid=$HOTSPOT_SSID
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=$HOTSPOT_PASSWORD
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP
rsn_pairwise=CCMP
EOF

    # Configure dnsmasq
    cat > /etc/dnsmasq.conf << EOF
# Interface to bind to
interface=$WIFI_INTERFACE

# Specify starting_ip,ending_ip,lease_time
dhcp-range=192.168.4.2,192.168.4.20,255.255.255.0,24h

# Router
dhcp-option=3,192.168.4.1

# DNS
dhcp-option=6,192.168.4.1

# Domain
domain=local

# Resolve local domains to edge server
address=/eduplatform.local/192.168.4.1
address=/school.local/192.168.4.1
EOF

    # Enable services
    systemctl enable hostapd
    systemctl enable dnsmasq
    
    print_success "WiFi hotspot configured"
}

# Configure firewall
configure_firewall() {
    print_status "Configuring firewall..."
    
    # Enable UFW
    ufw --force enable
    
    # Default policies
    ufw default deny incoming
    ufw default allow outgoing
    
    # SSH access
    ufw allow ssh
    
    # HTTP and HTTPS
    ufw allow 80/tcp
    ufw allow 443/tcp
    
    # Edge server port
    ufw allow 3001/tcp
    
    # DNS
    ufw allow 53/udp
    
    # DHCP
    ufw allow 67/udp
    ufw allow 68/udp
    
    # Configure NAT for hotspot
    cat > /etc/ufw/before.rules << 'EOF'
# NAT table rules
*nat
:POSTROUTING ACCEPT [0:0]

# Forward traffic from WiFi clients to internet
-A POSTROUTING -s 192.168.4.0/24 -o eth0 -j MASQUERADE

COMMIT

# Don't delete these required lines
*filter
:ufw-before-input - [0:0]
:ufw-before-output - [0:0]
:ufw-before-forward - [0:0]
:ufw-not-local - [0:0]

# Allow forwarding for hotspot
-A ufw-before-forward -i wlan0 -o eth0 -j ACCEPT
-A ufw-before-forward -i eth0 -o wlan0 -m state --state RELATED,ESTABLISHED -j ACCEPT

# End required lines
EOF

    # Enable IP forwarding
    echo 'net.ipv4.ip_forward=1' >> /etc/sysctl.conf
    
    print_success "Firewall configured"
}

# Create systemd service
create_systemd_service() {
    print_status "Creating systemd service..."
    
    cat > "/etc/systemd/system/$SERVICE_NAME.service" << EOF
[Unit]
Description=Educational Platform Edge Server
Documentation=https://github.com/eduplatform/edge-server
After=network.target

[Service]
Type=simple
User=$EDGE_USER
WorkingDirectory=$EDGE_DIR
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3001
Environment=DB_PATH=$EDGE_DIR/data/edge.db
Environment=LOG_PATH=/var/log/eduplatform
Environment=WIFI_INTERFACE=$WIFI_INTERFACE
Environment=WIFI_SSID=$HOTSPOT_SSID
Environment=WIFI_PASSWORD=$HOTSPOT_PASSWORD

# Security settings
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=$EDGE_DIR /var/log/eduplatform

[Install]
WantedBy=multi-user.target
EOF

    # Reload systemd and enable service
    systemctl daemon-reload
    systemctl enable "$SERVICE_NAME"
    
    print_success "Systemd service created"
}

# Configure nginx reverse proxy
configure_nginx() {
    print_status "Configuring nginx..."
    
    # Remove default site
    rm -f /etc/nginx/sites-enabled/default
    
    # Create edge server site configuration
    cat > "/etc/nginx/sites-available/eduplatform-edge" << 'EOF'
server {
    listen 80;
    server_name eduplatform.local school.local 192.168.4.1 localhost;
    
    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/xml+rss application/javascript application/json;
    
    # Static files
    location /static/ {
        alias /home/eduplatform/edge-server/public/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # Materials and uploads
    location /materials/ {
        alias /home/eduplatform/edge-server/public/materials/;
        expires 1h;
    }
    
    location /uploads/ {
        alias /home/eduplatform/edge-server/public/uploads/;
        expires 1h;
    }
    
    # Proxy to Node.js app
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }
    
    # WebSocket support
    location /socket.io/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Health check
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }
}
EOF

    # Enable site
    ln -sf "/etc/nginx/sites-available/eduplatform-edge" "/etc/nginx/sites-enabled/"
    
    # Test nginx configuration
    nginx -t
    
    # Enable and start nginx
    systemctl enable nginx
    systemctl restart nginx
    
    print_success "Nginx configured"
}

# Setup logging
setup_logging() {
    print_status "Setting up logging..."
    
    # Create log files
    touch "/var/log/eduplatform/edge.log"
    touch "/var/log/eduplatform/error.log"
    touch "/var/log/eduplatform/access.log"
    
    # Set permissions
    chown -R "$EDGE_USER:$EDGE_USER" "/var/log/eduplatform"
    chmod -R 644 "/var/log/eduplatform"
    
    # Configure logrotate
    cat > "/etc/logrotate.d/eduplatform" << EOF
/var/log/eduplatform/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 644 $EDGE_USER $EDGE_USER
    postrotate
        systemctl reload $SERVICE_NAME
    endscript
}
EOF

    print_success "Logging configured"
}

# Setup cron jobs
setup_cron() {
    print_status "Setting up cron jobs..."
    
    # Create cron jobs for the edge user
    sudo -u "$EDGE_USER" crontab << EOF
# Educational Platform Edge Server Cron Jobs

# Database cleanup (daily at 2 AM)
0 2 * * * cd $EDGE_DIR && node -e "require('./services/database-service').cleanup()"

# Database backup (daily at 3 AM)
0 3 * * * cd $EDGE_DIR && cp data/edge.db backups/edge-backup-\$(date +\%Y\%m\%d).db

# Log cleanup (weekly)
0 4 * * 0 find $EDGE_DIR/logs -name "*.log" -mtime +7 -delete

# System health check (every 5 minutes)
*/5 * * * * curl -s http://localhost/health > /dev/null || systemctl restart $SERVICE_NAME
EOF

    print_success "Cron jobs configured"
}

# Create management scripts
create_scripts() {
    print_status "Creating management scripts..."
    
    # Start script
    cat > "$EDGE_DIR/scripts/start.sh" << 'EOF'
#!/bin/bash
echo "Starting Educational Platform Edge Server..."
sudo systemctl start eduplatform-edge
sudo systemctl start nginx
sudo systemctl start hostapd
sudo systemctl start dnsmasq
echo "Services started"
EOF

    # Stop script
    cat > "$EDGE_DIR/scripts/stop.sh" << 'EOF'
#!/bin/bash
echo "Stopping Educational Platform Edge Server..."
sudo systemctl stop eduplatform-edge
sudo systemctl stop hostapd
sudo systemctl stop dnsmasq
echo "Services stopped"
EOF

    # Status script
    cat > "$EDGE_DIR/scripts/status.sh" << 'EOF'
#!/bin/bash
echo "=== Educational Platform Edge Server Status ==="
echo
echo "Edge Server:"
sudo systemctl status eduplatform-edge | grep -E "(Active|Main PID)"
echo
echo "WiFi Hotspot:"
sudo systemctl status hostapd | grep -E "(Active|Main PID)"
echo
echo "DNS/DHCP:"
sudo systemctl status dnsmasq | grep -E "(Active|Main PID)"
echo
echo "Web Server:"
sudo systemctl status nginx | grep -E "(Active|Main PID)"
echo
echo "Network Interface:"
ip addr show wlan0 | grep -E "(inet|state)"
echo
echo "Connected Clients:"
sudo cat /var/lib/dhcp/dhcpd.leases | grep "lease" | wc -l
EOF

    # Backup script
    cat > "$EDGE_DIR/scripts/backup.sh" << EOF
#!/bin/bash
BACKUP_DIR="$EDGE_DIR/backups"
DATE=\$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="edge-backup-\$DATE.tar.gz"

echo "Creating backup..."
tar -czf "\$BACKUP_DIR/\$BACKUP_FILE" \\
    --exclude="$EDGE_DIR/node_modules" \\
    --exclude="$EDGE_DIR/logs" \\
    --exclude="$EDGE_DIR/backups" \\
    "$EDGE_DIR"

echo "Backup created: \$BACKUP_FILE"
echo "Size: \$(du -hs \$BACKUP_DIR/\$BACKUP_FILE | cut -f1)"
EOF

    # Make scripts executable
    chmod +x "$EDGE_DIR/scripts"/*.sh
    chown -R "$EDGE_USER:$EDGE_USER" "$EDGE_DIR/scripts"
    
    print_success "Management scripts created"
}

# Main installation function
main() {
    print_status "Starting Educational Platform Edge Server installation..."
    print_status "Target user: $EDGE_USER"
    print_status "Installation directory: $EDGE_DIR"
    print_status "WiFi SSID: $HOTSPOT_SSID"
    
    print_status "Checking prerequisites..."
    check_root
    check_raspberry_pi
    
    print_status "Beginning installation..."
    update_system
    install_packages
    create_user
    setup_directories
    
    # Check if edge server files exist
    if [ ! -f "$EDGE_DIR/package.json" ]; then
        print_error "Edge server files not found at $EDGE_DIR"
        print_status "Please copy the edge server files to $EDGE_DIR before running this script"
        exit 1
    fi
    
    install_node_dependencies
    configure_hotspot
    configure_firewall
    create_systemd_service
    configure_nginx
    setup_logging
    setup_cron
    create_scripts
    
    print_success "Installation completed successfully!"
    print_status ""
    print_status "Next steps:"
    print_status "1. Copy your edge server files to: $EDGE_DIR"
    print_status "2. Start services: $EDGE_DIR/scripts/start.sh"
    print_status "3. Check status: $EDGE_DIR/scripts/status.sh"
    print_status ""
    print_status "Default access:"
    print_status "- Web Interface: http://192.168.4.1 or http://eduplatform.local"
    print_status "- WiFi Network: $HOTSPOT_SSID"
    print_status "- WiFi Password: $HOTSPOT_PASSWORD"
    print_status ""
    print_warning "Please change default passwords and update configuration files!"
}

# Run main function
main "$@"