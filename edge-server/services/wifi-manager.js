const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

class WiFiManager {
  constructor() {
    this.hotstpotActive = false;
    this.ssid = process.env.WIFI_SSID || 'EduPlatform-School';
    this.password = process.env.WIFI_PASSWORD || 'education2024';
    this.interface = process.env.WIFI_INTERFACE || 'wlan0';
  }

  async startHotspot() {
    try {
      console.log('Starting WiFi hotspot...');
      
      // Create hostapd configuration
      await this.createHostapdConfig();
      
      // Create dnsmasq configuration
      await this.createDnsmasqConfig();
      
      // Configure network interface
      await this.configureInterface();
      
      // Start hostapd
      await this.executeCommand('sudo systemctl start hostapd');
      
      // Start dnsmasq
      await this.executeCommand('sudo systemctl start dnsmasq');
      
      // Enable IP forwarding
      await this.executeCommand('echo 1 | sudo tee /proc/sys/net/ipv4/ip_forward');
      
      // Configure iptables for NAT
      await this.configureNAT();
      
      this.hotstpotActive = true;
      console.log(`WiFi hotspot started: ${this.ssid}`);
      
      return {
        success: true,
        ssid: this.ssid,
        interface: this.interface,
        ip: '192.168.4.1'
      };
    } catch (error) {
      console.error('Failed to start WiFi hotspot:', error);
      throw error;
    }
  }

  async stopHotspot() {
    try {
      console.log('Stopping WiFi hotspot...');
      
      // Stop services
      await this.executeCommand('sudo systemctl stop hostapd');
      await this.executeCommand('sudo systemctl stop dnsmasq');
      
      // Reset interface
      await this.executeCommand(`sudo ip addr flush dev ${this.interface}`);
      
      this.hotstpotActive = false;
      console.log('WiFi hotspot stopped');
      
      return { success: true };
    } catch (error) {
      console.error('Failed to stop WiFi hotspot:', error);
      throw error;
    }
  }

  async createHostapdConfig() {
    const config = `
interface=${this.interface}
driver=nl80211
ssid=${this.ssid}
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=${this.password}
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP
rsn_pairwise=CCMP
`;

    const configPath = '/tmp/hostapd.conf';
    await fs.writeFile(configPath, config.trim());
    
    // Copy to proper location with sudo
    await this.executeCommand(`sudo cp ${configPath} /etc/hostapd/hostapd.conf`);
  }

  async createDnsmasqConfig() {
    const config = `
# Interface to bind to
interface=${this.interface}

# Specify starting_ip,ending_ip,lease_time
dhcp-range=192.168.4.2,192.168.4.20,255.255.255.0,24h

# Router
dhcp-option=3,192.168.4.1

# DNS
dhcp-option=6,192.168.4.1

# Domain
domain=local

# Resolve names
address=/eduplatform.local/192.168.4.1
address=/school.local/192.168.4.1
`;

    const configPath = '/tmp/dnsmasq.conf';
    await fs.writeFile(configPath, config.trim());
    
    // Backup original and copy new config
    await this.executeCommand('sudo cp /etc/dnsmasq.conf /etc/dnsmasq.conf.backup');
    await this.executeCommand(`sudo cp ${configPath} /etc/dnsmasq.conf`);
  }

  async configureInterface() {
    // Stop network manager on the interface
    await this.executeCommand('sudo systemctl stop NetworkManager');
    
    // Bring interface down
    await this.executeCommand(`sudo ip link set dev ${this.interface} down`);
    
    // Set static IP
    await this.executeCommand(`sudo ip addr add 192.168.4.1/24 dev ${this.interface}`);
    
    // Bring interface up
    await this.executeCommand(`sudo ip link set dev ${this.interface} up`);
  }

  async configureNAT() {
    const commands = [
      'sudo iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE',
      `sudo iptables -A FORWARD -i eth0 -o ${this.interface} -m state --state RELATED,ESTABLISHED -j ACCEPT`,
      `sudo iptables -A FORWARD -i ${this.interface} -o eth0 -j ACCEPT`
    ];

    for (const command of commands) {
      try {
        await this.executeCommand(command);
      } catch (error) {
        console.warn(`NAT command failed: ${command}`, error.message);
      }
    }
  }

  async getStatus() {
    try {
      // Check if hostapd is running
      const hostapdStatus = await this.executeCommand('sudo systemctl is-active hostapd');
      const dnsmasqStatus = await this.executeCommand('sudo systemctl is-active dnsmasq');
      
      // Get connected clients
      const clients = await this.getConnectedClients();
      
      // Get interface info
      const interfaceInfo = await this.getInterfaceInfo();
      
      return {
        active: hostapdStatus.trim() === 'active' && dnsmasqStatus.trim() === 'active',
        ssid: this.ssid,
        interface: this.interface,
        connectedClients: clients,
        interfaceInfo
      };
    } catch (error) {
      return {
        active: false,
        error: error.message
      };
    }
  }

  async getConnectedClients() {
    try {
      // Parse DHCP leases
      const leasesContent = await fs.readFile('/var/lib/dhcp/dhcpd.leases', 'utf8');
      const clients = [];
      
      // Simple parsing - in production, use a proper DHCP lease parser
      const lines = leasesContent.split('\n');
      let currentClient = {};
      
      for (const line of lines) {
        const trimmed = line.trim();
        
        if (trimmed.startsWith('lease ')) {
          currentClient.ip = trimmed.split(' ')[1];
        } else if (trimmed.startsWith('client-hostname')) {
          currentClient.hostname = trimmed.split('"')[1];
        } else if (trimmed.startsWith('hardware ethernet')) {
          currentClient.mac = trimmed.split(' ')[2].replace(';', '');
        } else if (trimmed === '}' && currentClient.ip) {
          clients.push({...currentClient});
          currentClient = {};
        }
      }
      
      return clients;
    } catch (error) {
      console.warn('Could not read DHCP leases:', error.message);
      return [];
    }
  }

  async getInterfaceInfo() {
    try {
      const output = await this.executeCommand(`ip addr show ${this.interface}`);
      const lines = output.split('\n');
      
      let info = {
        name: this.interface,
        state: 'DOWN',
        ip: null,
        mac: null
      };
      
      for (const line of lines) {
        if (line.includes('state UP')) {
          info.state = 'UP';
        } else if (line.includes('inet ')) {
          const match = line.match(/inet ([0-9.]+\/[0-9]+)/);
          if (match) info.ip = match[1];
        } else if (line.includes('link/ether')) {
          const match = line.match(/link\/ether ([0-9a-f:]+)/);
          if (match) info.mac = match[1];
        }
      }
      
      return info;
    } catch (error) {
      return { error: error.message };
    }
  }

  async restartNetworking() {
    try {
      await this.executeCommand('sudo systemctl restart networking');
      await this.executeCommand('sudo systemctl restart NetworkManager');
      return { success: true };
    } catch (error) {
      throw new Error(`Failed to restart networking: ${error.message}`);
    }
  }

  executeCommand(command) {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`Command failed: ${command}\n${error.message}`));
          return;
        }
        resolve(stdout);
      });
    });
  }

  // Install required packages
  async installDependencies() {
    const packages = ['hostapd', 'dnsmasq', 'iptables'];
    
    try {
      console.log('Installing WiFi hotspot dependencies...');
      
      for (const package of packages) {
        console.log(`Installing ${package}...`);
        await this.executeCommand(`sudo apt-get install -y ${package}`);
      }
      
      // Enable services
      await this.executeCommand('sudo systemctl enable hostapd');
      await this.executeCommand('sudo systemctl enable dnsmasq');
      
      console.log('Dependencies installed successfully');
      return { success: true };
    } catch (error) {
      throw new Error(`Failed to install dependencies: ${error.message}`);
    }
  }

  // Setup firewall rules
  async setupFirewall() {
    try {
      const rules = [
        'sudo iptables -F',
        'sudo iptables -t nat -F',
        'sudo iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE',
        `sudo iptables -A FORWARD -i eth0 -o ${this.interface} -m state --state RELATED,ESTABLISHED -j ACCEPT`,
        `sudo iptables -A FORWARD -i ${this.interface} -o eth0 -j ACCEPT`,
        'sudo sh -c "iptables-save > /etc/iptables.ipv4.nat"'
      ];

      for (const rule of rules) {
        await this.executeCommand(rule);
      }

      // Create startup script to restore iptables
      const startupScript = `#!/bin/bash
iptables-restore < /etc/iptables.ipv4.nat
`;
      
      await fs.writeFile('/tmp/iptables-restore.sh', startupScript);
      await this.executeCommand('sudo mv /tmp/iptables-restore.sh /etc/init.d/');
      await this.executeCommand('sudo chmod +x /etc/init.d/iptables-restore.sh');
      await this.executeCommand('sudo update-rc.d iptables-restore.sh defaults');

      return { success: true };
    } catch (error) {
      throw new Error(`Failed to setup firewall: ${error.message}`);
    }
  }
}

module.exports = new WiFiManager();