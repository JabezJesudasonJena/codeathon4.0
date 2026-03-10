#!/bin/bash

# Educational Platform Edge Server - Backup Script
# Create comprehensive backup of edge server data and configuration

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

# Configuration
EDGE_DIR="$(dirname "$0")/.."
BACKUP_DIR="$EDGE_DIR/backups"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_NAME="edge-backup-$DATE"
BACKUP_FILE="$BACKUP_DIR/$BACKUP_NAME.tar.gz"
MAX_BACKUPS=10

# Create backup directory
mkdir -p "$BACKUP_DIR"

print_status "Starting backup process..."
print_status "Backup file: $BACKUP_FILE"

# Create temporary directory for backup
TEMP_BACKUP="/tmp/$BACKUP_NAME"
rm -rf "$TEMP_BACKUP"
mkdir -p "$TEMP_BACKUP"

trap 'rm -rf "$TEMP_BACKUP"' EXIT

cd "$EDGE_DIR"

# Database backup
print_status "Backing up database..."
if [ -f "data/edge.db" ]; then
    mkdir -p "$TEMP_BACKUP/data"
    cp "data/edge.db" "$TEMP_BACKUP/data/"
    sqlite3 "data/edge.db" ".dump" > "$TEMP_BACKUP/data/edge.sql"
    print_success "Database backup complete"
else
    print_status "No database file found"
fi

# Configuration files
print_status "Backing up configuration files..."
mkdir -p "$TEMP_BACKUP/config"

# Edge server configuration
[ -f ".env" ] && cp ".env" "$TEMP_BACKUP/config/"
[ -f "package.json" ] && cp "package.json" "$TEMP_BACKUP/config/"

# System configuration files (if accessible)
if [ "$EUID" -eq 0 ]; then
    # WiFi configuration
    [ -f "/etc/hostapd/hostapd.conf" ] && cp "/etc/hostapd/hostapd.conf" "$TEMP_BACKUP/config/"
    [ -f "/etc/dnsmasq.conf" ] && cp "/etc/dnsmasq.conf" "$TEMP_BACKUP/config/"
    
    # Nginx configuration
    [ -f "/etc/nginx/sites-available/eduplatform-edge" ] && {
        mkdir -p "$TEMP_BACKUP/config/nginx"
        cp "/etc/nginx/sites-available/eduplatform-edge" "$TEMP_BACKUP/config/nginx/"
    }
    
    # Systemd service
    [ -f "/etc/systemd/system/eduplatform-edge.service" ] && {
        mkdir -p "$TEMP_BACKUP/config/systemd"
        cp "/etc/systemd/system/eduplatform-edge.service" "$TEMP_BACKUP/config/systemd/"
    }
fi

print_success "Configuration backup complete"

# Application files
print_status "Backing up application files..."
mkdir -p "$TEMP_BACKUP/app"

# Core application files
cp -r "services" "$TEMP_BACKUP/app/" 2>/dev/null || true
cp -r "routes" "$TEMP_BACKUP/app/" 2>/dev/null || true
cp -r "scripts" "$TEMP_BACKUP/app/" 2>/dev/null || true
cp "server.js" "$TEMP_BACKUP/app/" 2>/dev/null || true

print_success "Application files backup complete"

# User data and uploaded files
print_status "Backing up user data..."
if [ -d "public/uploads" ]; then
    mkdir -p "$TEMP_BACKUP/uploads"
    cp -r "public/uploads"/* "$TEMP_BACKUP/uploads/" 2>/dev/null || true
    print_success "User uploads backup complete"
fi

if [ -d "public/materials" ]; then
    mkdir -p "$TEMP_BACKUP/materials"
    cp -r "public/materials"/* "$TEMP_BACKUP/materials/" 2>/dev/null || true
    print_success "Learning materials backup complete"
fi

# Logs (recent only)
print_status "Backing up recent logs..."
mkdir -p "$TEMP_BACKUP/logs"

# Application logs
if [ -d "logs" ]; then
    find "logs" -name "*.log" -mtime -7 -exec cp {} "$TEMP_BACKUP/logs/" \; 2>/dev/null || true
fi

# System logs (if accessible)
if [ "$EUID" -eq 0 ]; then
    journalctl -u eduplatform-edge --since="7 days ago" > "$TEMP_BACKUP/logs/eduplatform-edge.log" 2>/dev/null || true
    journalctl -u hostapd --since="7 days ago" > "$TEMP_BACKUP/logs/hostapd.log" 2>/dev/null || true
    journalctl -u dnsmasq --since="7 days ago" > "$TEMP_BACKUP/logs/dnsmasq.log" 2>/dev/null || true
fi

print_success "Logs backup complete"

# System information
print_status "Collecting system information..."
mkdir -p "$TEMP_BACKUP/system"

# System info
uname -a > "$TEMP_BACKUP/system/uname.txt"
df -h > "$TEMP_BACKUP/system/disk_usage.txt" 2>/dev/null || true
free -h > "$TEMP_BACKUP/system/memory.txt" 2>/dev/null || true
ps aux > "$TEMP_BACKUP/system/processes.txt" 2>/dev/null || true
netstat -tuln > "$TEMP_BACKUP/system/network.txt" 2>/dev/null || true

# Network configuration
ip addr show > "$TEMP_BACKUP/system/ip_config.txt" 2>/dev/null || ifconfig > "$TEMP_BACKUP/system/ip_config.txt" 2>/dev/null || true
ip route show > "$TEMP_BACKUP/system/routes.txt" 2>/dev/null || route -n > "$TEMP_BACKUP/system/routes.txt" 2>/dev/null || true

# Package information
dpkg -l > "$TEMP_BACKUP/system/packages.txt" 2>/dev/null || rpm -qa > "$TEMP_BACKUP/system/packages.txt" 2>/dev/null || true

print_success "System information collected"

# Create backup metadata
print_status "Creating backup metadata..."
cat > "$TEMP_BACKUP/backup_info.txt" << EOF
Backup Information
==================
Backup Date: $(date)
Hostname: $(hostname)
Backup Name: $BACKUP_NAME
Platform: $(uname -s) $(uname -r)
Architecture: $(uname -m)
Backup Creator: $(whoami)
Backup Script Version: 1.0

Contents:
- Database (SQLite dump and file)
- Configuration files
- Application code
- User uploads and materials
- Recent logs (7 days)
- System information

Restore Instructions:
1. Extract backup: tar -xzf $BACKUP_FILE
2. Copy files to edge server directory
3. Restore database: sqlite3 new_edge.db < edge.sql
4. Update configuration files
5. Restart services

EOF

print_success "Backup metadata created"

# Create compressed archive
print_status "Creating compressed archive..."
cd /tmp
tar -czf "$BACKUP_FILE" "$BACKUP_NAME"

# Verify backup
if [ -f "$BACKUP_FILE" ]; then
    BACKUP_SIZE=$(du -hs "$BACKUP_FILE" | cut -f1)
    print_success "Backup created successfully"
    echo "  File: $BACKUP_FILE"
    echo "  Size: $BACKUP_SIZE"
    
    # Test archive integrity
    if tar -tzf "$BACKUP_FILE" >/dev/null 2>&1; then
        print_success "Backup integrity verified"
    else
        print_error "Backup integrity check failed"
        exit 1
    fi
else
    print_error "Backup creation failed"
    exit 1
fi

# Clean up old backups
print_status "Cleaning up old backups..."
cd "$BACKUP_DIR"
ls -1t edge-backup-*.tar.gz 2>/dev/null | tail -n +$((MAX_BACKUPS + 1)) | xargs rm -f 2>/dev/null || true

BACKUP_COUNT=$(ls -1 edge-backup-*.tar.gz 2>/dev/null | wc -l)
print_status "Backup retention: $BACKUP_COUNT/$MAX_BACKUPS backups kept"

# Summary
echo ""
print_success "Backup process completed successfully!"
echo ""
echo "Backup Details:"
echo "  File: $BACKUP_FILE"
echo "  Size: $BACKUP_SIZE"
echo "  Date: $(date)"
echo ""
echo "To restore this backup:"
echo "  1. Extract: tar -xzf $BACKUP_FILE"
echo "  2. Review: cat $BACKUP_NAME/backup_info.txt"
echo "  3. Follow restore instructions in backup_info.txt"
echo ""
echo "Available backups:"
ls -lh "$BACKUP_DIR"/edge-backup-*.tar.gz 2>/dev/null | tail -5 || echo "  No previous backups found"

print_status "Backup complete"