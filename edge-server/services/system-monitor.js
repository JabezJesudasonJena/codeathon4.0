const os = require('os');
const fs = require('fs').promises;
const { exec } = require('child_process');
const path = require('path');

class SystemMonitorService {
  constructor() {
    this.metrics = {
      system: {},
      network: {},
      storage: {},
      services: {},
      temperature: null,
      lastUpdated: null
    };
    this.updateInterval = 30000; // 30 seconds
    this.monitoringActive = false;
    this.alertThresholds = {
      cpuUsage: 90,
      memoryUsage: 90,
      diskUsage: 85,
      temperature: 80,
      networkErrors: 100
    };
  }

  async initialize() {
    try {
      console.log('Initializing system monitoring...');
      await this.updateMetrics();
      this.startMonitoring();
      console.log('System monitoring started');
    } catch (error) {
      console.error('Failed to initialize system monitoring:', error);
      throw error;
    }
  }

  startMonitoring() {
    if (this.monitoringActive) return;
    
    this.monitoringActive = true;
    this.monitoringInterval = setInterval(async () => {
      try {
        await this.updateMetrics();
        await this.checkAlerts();
      } catch (error) {
        console.error('Error updating system metrics:', error);
      }
    }, this.updateInterval);
  }

  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringActive = false;
    }
  }

  async updateMetrics() {
    try {
      // System metrics
      this.metrics.system = await this.getSystemMetrics();
      
      // Network metrics
      this.metrics.network = await this.getNetworkMetrics();
      
      // Storage metrics
      this.metrics.storage = await this.getStorageMetrics();
      
      // Service status
      this.metrics.services = await this.getServiceStatus();
      
      // Temperature (Raspberry Pi specific)
      this.metrics.temperature = await this.getTemperature();
      
      this.metrics.lastUpdated = new Date().toISOString();
    } catch (error) {
      console.error('Error updating metrics:', error);
    }
  }

  async getSystemMetrics() {
    const loadAvg = os.loadavg();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const uptime = os.uptime();
    
    return {
      hostname: os.hostname(),
      platform: os.platform(),
      architecture: os.arch(),
      uptime: uptime,
      uptimeFormatted: this.formatUptime(uptime),
      loadAverage: {
        '1min': loadAvg[0],
        '5min': loadAvg[1],
        '15min': loadAvg[2]
      },
      memory: {
        total: totalMem,
        free: freeMem,
        used: totalMem - freeMem,
        usagePercent: Math.round(((totalMem - freeMem) / totalMem) * 100)
      },
      cpu: {
        count: os.cpus().length,
        model: os.cpus()[0]?.model || 'Unknown',
        usage: await this.getCpuUsage()
      }
    };
  }

  async getCpuUsage() {
    try {
      const command = "top -bn1 | grep 'Cpu(s)' | sed 's/.*, *\\([0-9.]*\\)%* id.*/\\1/' | awk '{print 100 - $1}'";
      const usage = await this.executeCommand(command);
      return parseFloat(usage.trim()) || 0;
    } catch (error) {
      return 0;
    }
  }

  async getNetworkMetrics() {
    try {
      const interfaces = os.networkInterfaces();
      const networkStats = {};

      for (const [name, addresses] of Object.entries(interfaces)) {
        if (name !== 'lo') { // Skip loopback
          networkStats[name] = {
            addresses: addresses.map(addr => ({
              address: addr.address,
              family: addr.family,
              internal: addr.internal
            })),
            status: 'active'
          };
        }
      }

      // Get WiFi status
      try {
        const wifiStatus = await this.getWiFiStatus();
        networkStats.wifi = wifiStatus;
      } catch (error) {
        networkStats.wifi = { status: 'unknown', error: error.message };
      }

      return networkStats;
    } catch (error) {
      return { error: error.message };
    }
  }

  async getWiFiStatus() {
    try {
      const hostapdStatus = await this.executeCommand('systemctl is-active hostapd');
      const dnsmasqStatus = await this.executeCommand('systemctl is-active dnsmasq');
      
      // Get connected clients
      let connectedClients = 0;
      try {
        const leases = await fs.readFile('/var/lib/dhcp/dhcpd.leases', 'utf8');
        connectedClients = (leases.match(/lease/g) || []).length;
      } catch {
        // File might not exist or be accessible
      }

      return {
        hotspot: {
          active: hostapdStatus.trim() === 'active',
          dhcp: dnsmasqStatus.trim() === 'active',
          connectedClients
        }
      };
    } catch (error) {
      return { error: error.message };
    }
  }

  async getStorageMetrics() {
    try {
      const dfOutput = await this.executeCommand('df -h');
      const lines = dfOutput.split('\n').slice(1); // Skip header
      const disks = [];

      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 6 && parts[0].startsWith('/')) {
          disks.push({
            filesystem: parts[0],
            size: parts[1],
            used: parts[2],
            available: parts[3],
            usagePercent: parseInt(parts[4].replace('%', '')),
            mountPoint: parts[5]
          });
        }
      }

      return { disks };
    } catch (error) {
      return { error: error.message };
    }
  }

  async getServiceStatus() {
    const services = [
      'eduplatform-edge',
      'hostapd',
      'dnsmasq',
      'nginx',
      'ssh'
    ];

    const status = {};
    
    for (const service of services) {
      try {
        const isActive = await this.executeCommand(`systemctl is-active ${service}`);
        const isEnabled = await this.executeCommand(`systemctl is-enabled ${service}`);
        
        status[service] = {
          active: isActive.trim() === 'active',
          enabled: isEnabled.trim() === 'enabled',
          status: isActive.trim()
        };
      } catch (error) {
        status[service] = {
          active: false,
          enabled: false,
          status: 'unknown',
          error: error.message
        };
      }
    }

    return status;
  }

  async getTemperature() {
    try {
      // Raspberry Pi temperature
      const temp = await this.executeCommand('cat /sys/class/thermal/thermal_zone0/temp');
      const celsius = parseInt(temp.trim()) / 1000;
      return {
        celsius,
        fahrenheit: (celsius * 9/5) + 32,
        status: celsius > 70 ? 'hot' : celsius > 50 ? 'warm' : 'normal'
      };
    } catch (error) {
      return null;
    }
  }

  async checkAlerts() {
    const alerts = [];
    const { system, storage, temperature } = this.metrics;

    // CPU usage alert
    if (system.cpu?.usage > this.alertThresholds.cpuUsage) {
      alerts.push({
        type: 'warning',
        component: 'cpu',
        message: `High CPU usage: ${system.cpu.usage.toFixed(1)}%`
      });
    }

    // Memory usage alert
    if (system.memory?.usagePercent > this.alertThresholds.memoryUsage) {
      alerts.push({
        type: 'warning',
        component: 'memory',
        message: `High memory usage: ${system.memory.usagePercent}%`
      });
    }

    // Disk usage alerts
    if (storage.disks) {
      for (const disk of storage.disks) {
        if (disk.usagePercent > this.alertThresholds.diskUsage) {
          alerts.push({
            type: 'warning',
            component: 'storage',
            message: `High disk usage on ${disk.mountPoint}: ${disk.usagePercent}%`
          });
        }
      }
    }

    // Temperature alert
    if (temperature && temperature.celsius > this.alertThresholds.temperature) {
      alerts.push({
        type: 'critical',
        component: 'temperature',
        message: `High temperature: ${temperature.celsius.toFixed(1)}°C`
      });
    }

    if (alerts.length > 0) {
      console.warn('System alerts:', alerts);
      // Here you could send alerts to external monitoring system
    }

    return alerts;
  }

  getMetrics() {
    return {
      ...this.metrics,
      alerts: this.getLastAlerts()
    };
  }

  getLastAlerts() {
    // In a real implementation, you'd store alerts in database
    return [];
  }

  async getSystemHealth() {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        checks: {
          system: 'pass',
          network: 'pass',
          storage: 'pass',
          services: 'pass',
          temperature: 'pass'
        }
      };

      // Check system health
      if (this.metrics.system.memory?.usagePercent > 90) {
        health.checks.system = 'fail';
        health.status = 'unhealthy';
      }

      // Check storage health
      if (this.metrics.storage.disks?.some(disk => disk.usagePercent > 90)) {
        health.checks.storage = 'fail';
        health.status = 'unhealthy';
      }

      // Check service health
      const criticalServices = ['eduplatform-edge', 'hostapd', 'dnsmasq'];
      const servicesDown = criticalServices.filter(service => 
        !this.metrics.services[service]?.active
      );
      
      if (servicesDown.length > 0) {
        health.checks.services = 'fail';
        health.status = 'unhealthy';
      }

      // Check temperature
      if (this.metrics.temperature?.celsius > 80) {
        health.checks.temperature = 'fail';
        health.status = 'degraded';
      }

      return health;
    } catch (error) {
      return {
        status: 'unknown',
        timestamp: new Date().toISOString(),
        error: error.message
      };
    }
  }

  formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    
    return parts.length > 0 ? parts.join(' ') : '< 1m';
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

  // Performance optimization methods
  async optimizeSystem() {
    try {
      const optimizations = [];

      // Clear cache if memory usage is high
      if (this.metrics.system.memory?.usagePercent > 80) {
        await this.executeCommand('sync && echo 3 > /proc/sys/vm/drop_caches');
        optimizations.push('Cleared system cache');
      }

      // Restart services if they're consuming too much memory
      // This would require more sophisticated monitoring

      return {
        success: true,
        optimizations,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  async generateReport() {
    const metrics = this.getMetrics();
    const health = await this.getSystemHealth();
    
    return {
      reportGenerated: new Date().toISOString(),
      systemHealth: health,
      systemMetrics: metrics,
      recommendations: this.generateRecommendations(metrics, health)
    };
  }

  generateRecommendations(metrics, health) {
    const recommendations = [];

    if (metrics.system.memory?.usagePercent > 80) {
      recommendations.push({
        type: 'performance',
        priority: 'medium',
        description: 'Consider adding more RAM or optimizing memory usage'
      });
    }

    if (metrics.temperature?.celsius > 70) {
      recommendations.push({
        type: 'hardware',
        priority: 'high',
        description: 'Improve cooling - check fans and ventilation'
      });
    }

    return recommendations;
  }
}

module.exports = new SystemMonitorService();