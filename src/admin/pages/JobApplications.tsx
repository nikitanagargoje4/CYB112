import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Phone, 
  Mail, 
  Trash2, 
  CheckCircle, 
  Download, 
  Search,
  Filter,
  Calendar,
  User,
  Briefcase,
  MapPin,
  FileText,
  Eye,
  XCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/config/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JobApplication {
  id: number;
  job_id: number;
  job_title: string;
  applicant_name: string;
  applicant_email: string;
  applicant_phone: string | null;
  resume_path: string;
  resume_original_name: string;
  status: 'new' | 'reviewed' | 'shortlisted' | 'rejected' | 'contacted';
  created_at: string;
  job_department?: string;
  job_location?: string;
  job_type?: string;
  job_experience?: string;
  notes?: string;
}

export default function JobApplications() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [filteredApplications, setFilteredApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<JobApplication | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, searchTerm, statusFilter]);

  const fetchApplications = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/job-applications-admin.php`, {
        credentials: 'include',
      });

      const data = await response.json();
      if (data.success) {
        setApplications(data.data);
      } else {
        toast.error('Failed to fetch applications');
      }
    } catch (error) {
      console.error('Error fetching applications:', error);
      toast.error('Error loading applications');
    } finally {
      setLoading(false);
    }
  };

  const filterApplications = () => {
    let filtered = [...applications];

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(app => app.status === statusFilter);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(app =>
        app.applicant_name.toLowerCase().includes(term) ||
        app.applicant_email.toLowerCase().includes(term) ||
        app.job_title.toLowerCase().includes(term) ||
        (app.applicant_phone && app.applicant_phone.toLowerCase().includes(term))
      );
    }

    setFilteredApplications(filtered);
  };

  const handleCall = (application: JobApplication) => {
    if (application.applicant_phone) {
      window.location.href = `tel:${application.applicant_phone}`;
      updateStatus(application.id, 'contacted');
    } else {
      toast.error('No phone number available');
    }
  };

  const handleEmail = (application: JobApplication) => {
    const subject = encodeURIComponent(`Re: Application for ${application.job_title}`);
    const body = encodeURIComponent(`Dear ${application.applicant_name},\n\nThank you for your application for the ${application.job_title} position at Cybaem Tech.\n\nBest regards,\nHR Team`);
    window.location.href = `mailto:${application.applicant_email}?subject=${subject}&body=${body}`;
    updateStatus(application.id, 'contacted');
  };

  const handleMarkAsReviewed = async (application: JobApplication) => {
    const newStatus = application.status === 'new' ? 'reviewed' : 'new';
    await updateStatus(application.id, newStatus);
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/job-applications-admin.php/${id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('Status updated successfully');
        fetchApplications();
      } else {
        toast.error('Failed to update status');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Error updating status');
    }
  };

  const handleDelete = async () => {
    if (!selectedApplication) return;

    try {
      const response = await fetch(`${API_BASE_URL}/job-applications-admin.php/${selectedApplication.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const data = await response.json();
      if (data.success) {
        toast.success('Application deleted successfully');
        fetchApplications();
        setDeleteDialogOpen(false);
        setSelectedApplication(null);
      } else {
        toast.error('Failed to delete application');
      }
    } catch (error) {
      console.error('Error deleting application:', error);
      toast.error('Error deleting application');
    }
  };

  const handleDownloadResume = (application: JobApplication) => {
    const resumeUrl = `${API_BASE_URL.replace('/api', '')}/${application.resume_path}`;
    window.open(resumeUrl, '_blank');
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; className: string }> = {
      new: { label: 'New', className: 'bg-blue-500 hover:bg-blue-600' },
      reviewed: { label: 'Reviewed', className: 'bg-gray-500 hover:bg-gray-600' },
      shortlisted: { label: 'Shortlisted', className: 'bg-green-500 hover:bg-green-600' },
      contacted: { label: 'Contacted', className: 'bg-purple-500 hover:bg-purple-600' },
      rejected: { label: 'Rejected', className: 'bg-red-500 hover:bg-red-600' },
    };

    const config = statusConfig[status] || statusConfig.new;
    return <Badge className={config.className}>{config.label}</Badge>;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-gray-500">Loading applications...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Job Applications</h1>
          <p className="text-gray-500 mt-1">Manage and review job applications</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-lg px-4 py-2">
            Total: {filteredApplications.length}
          </Badge>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search by name, email, job title, or phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="shortlisted">Shortlisted</SelectItem>
                <SelectItem value="contacted">Contacted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Applications List */}
      <div className="grid gap-4">
        {filteredApplications.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-500">No applications found</p>
            </CardContent>
          </Card>
        ) : (
          filteredApplications.map((application) => (
            <Card key={application.id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-start gap-3">
                      <div className="bg-blue-100 p-2 rounded-lg">
                        <Briefcase className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <CardTitle className="text-xl mb-2">{application.job_title}</CardTitle>
                        <div className="flex flex-wrap gap-2 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            {application.applicant_name}
                          </span>
                          <span className="flex items-center gap-1">
                            <Mail className="h-4 w-4" />
                            {application.applicant_email}
                          </span>
                          {application.applicant_phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="h-4 w-4" />
                              {application.applicant_phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(application.status)}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex flex-wrap gap-3 text-sm text-gray-600">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {formatDate(application.created_at)}
                    </span>
                    {application.job_department && (
                      <span className="flex items-center gap-1">
                        <FileText className="h-4 w-4" />
                        {application.job_department}
                      </span>
                    )}
                    {application.job_location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        {application.job_location}
                      </span>
                    )}
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedApplication(application);
                        setViewDialogOpen(true);
                      }}
                      className="gap-2"
                    >
                      <Eye className="h-4 w-4" />
                      View
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCall(application)}
                      disabled={!application.applicant_phone}
                      className="gap-2"
                    >
                      <Phone className="h-4 w-4" />
                      Call
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEmail(application)}
                      className="gap-2"
                    >
                      <Mail className="h-4 w-4" />
                      Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleMarkAsReviewed(application)}
                      className="gap-2"
                    >
                      {application.status === 'new' ? (
                        <>
                          <CheckCircle className="h-4 w-4" />
                          Mark Reviewed
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" />
                          Mark New
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadResume(application)}
                      className="gap-2"
                    >
                      <Download className="h-4 w-4" />
                      Resume
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setSelectedApplication(application);
                        setDeleteDialogOpen(true);
                      }}
                      className="gap-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* View Details Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Application Details</DialogTitle>
            <DialogDescription>
              Complete information about the job application
            </DialogDescription>
          </DialogHeader>
          {selectedApplication && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Job Title</label>
                  <p className="text-lg font-semibold">{selectedApplication.job_title}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Status</label>
                  <div className="mt-1">{getStatusBadge(selectedApplication.status)}</div>
                </div>
              </div>
              
              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Applicant Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Name</label>
                    <p>{selectedApplication.applicant_name}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Email</label>
                    <p>{selectedApplication.applicant_email}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Phone</label>
                    <p>{selectedApplication.applicant_phone || 'Not provided'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Applied On</label>
                    <p>{formatDate(selectedApplication.created_at)}</p>
                  </div>
                </div>
              </div>

              {(selectedApplication.job_department || selectedApplication.job_location) && (
                <div className="border-t pt-4">
                  <h4 className="font-semibold mb-3">Job Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedApplication.job_department && (
                      <div>
                        <label className="text-sm font-medium text-gray-500">Department</label>
                        <p>{selectedApplication.job_department}</p>
                      </div>
                    )}
                    {selectedApplication.job_location && (
                      <div>
                        <label className="text-sm font-medium text-gray-500">Location</label>
                        <p>{selectedApplication.job_location}</p>
                      </div>
                    )}
                    {selectedApplication.job_type && (
                      <div>
                        <label className="text-sm font-medium text-gray-500">Type</label>
                        <p>{selectedApplication.job_type}</p>
                      </div>
                    )}
                    {selectedApplication.job_experience && (
                      <div>
                        <label className="text-sm font-medium text-gray-500">Experience</label>
                        <p>{selectedApplication.job_experience}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="border-t pt-4">
                <Button
                  onClick={() => handleDownloadResume(selectedApplication)}
                  className="w-full"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Resume ({selectedApplication.resume_original_name})
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the application from{' '}
              <strong>{selectedApplication?.applicant_name}</strong> for{' '}
              <strong>{selectedApplication?.job_title}</strong>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
